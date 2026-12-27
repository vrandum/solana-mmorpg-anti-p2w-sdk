using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace ServerPlugins.Registry;

public sealed class SupplyCapsConfig
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
    };

    public string SeasonCode { get; init; } = "S1-LAUNCH";
    public bool Enabled { get; init; } = true;
    public double DefaultReopenOnDestroyPct { get; init; } = 50.0;
    public string CapReachedBehavior { get; init; } = "EVENT_CRAFT_ONLY";
    public List<SupplyCapRule> Caps { get; init; } = new();

    public static SupplyCapsConfig LoadFromFile(string path)
    {
        if (!File.Exists(path))
        {
            throw new FileNotFoundException($"Arquivo supply-caps.json não encontrado: {path}", path);
        }

        var json = File.ReadAllText(path);
        return JsonSerializer.Deserialize<SupplyCapsConfig>(json, JsonOptions)
            ?? throw new InvalidOperationException("Falha ao carregar supply-caps.json.");
    }
}

public sealed class SupplyCapRule
{
    public string CapKey { get; init; } = string.Empty;
    public string DisplayName { get; init; } = string.Empty;
    public byte ItemGroup { get; init; }
    public List<short> ItemNumbers { get; init; } = new();
    public int MaxActiveSupply { get; init; }
    public double ReopenOnDestroyPct { get; init; } = 50.0;
    public List<string> AllowedOrigins { get; init; } = new();
}

public enum TrackedItemStatus
{
    Active,
    EscrowLocked,
    NftLocked,
    Destroyed,
    Quarantined,
}

public sealed class TrackedItemRecord
{
    public Guid ItemUuid { get; init; }
    public string CapKey { get; init; } = string.Empty;
    public byte ItemGroup { get; init; }
    public short ItemNumber { get; init; }
    public int ItemLevel { get; set; }
    public string OriginSource { get; init; } = string.Empty;
    public string CurrentOwnerAccount { get; set; } = string.Empty;
    public string CurrentContainer { get; set; } = "Inventory";
    public TrackedItemStatus Status { get; set; } = TrackedItemStatus.Active;
    public DateTimeOffset MintedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}

public sealed record ItemCustodyEvent(
    long EventId,
    Guid ItemUuid,
    string EventType,
    string? FromAccount,
    string? ToAccount,
    string? ReferenceId,
    string PrevHash,
    string EventHash,
    DateTimeOffset OccurredAtUtc);

public sealed record DupeIncident(
    long IncidentId,
    Guid ItemUuid,
    IReadOnlyList<string> DetectedAccounts,
    IReadOnlyList<string> DetectedContainers,
    string ActionTaken,
    DateTimeOffset DetectedAtUtc);

public sealed record SupplyCapSnapshot(
    string CapKey,
    string DisplayName,
    int MaxActiveSupply,
    int EffectiveMaxSupply,
    int ActiveCount,
    int DestroyedCount,
    int RemainingSlots);

public sealed record MintResult(bool Success, TrackedItemRecord? Item, string? RejectionReason);

public sealed record DupeScanObservation(Guid ItemUuid, string Account, string Container);

/// <summary>
/// Motor de Registro Global de Itens (UUID), Supply Caps e Anti-Dupe em tempo real.
/// </summary>
public sealed class ItemRegistryEngine
{
    private readonly SupplyCapsConfig _config;
    private readonly Dictionary<string, SupplyCapRule> _rulesByKey;
    private readonly ConcurrentDictionary<Guid, TrackedItemRecord> _items = new();
    private readonly ConcurrentDictionary<string, int> _destroyedByCap = new();
    private readonly ConcurrentDictionary<Guid, List<ItemCustodyEvent>> _history = new();
    private readonly ConcurrentQueue<DupeIncident> _dupeIncidents = new();
    private readonly object _mintLock = new();
    private long _eventSeq;
    private long _incidentSeq;

    public ItemRegistryEngine(SupplyCapsConfig config)
    {
        _config = config ?? throw new ArgumentNullException(nameof(config));
        _rulesByKey = _config.Caps.ToDictionary(c => c.CapKey, StringComparer.OrdinalIgnoreCase);
    }

    public MintResult TryMintTrackedItem(
        string capKey,
        byte itemGroup,
        short itemNumber,
        int itemLevel,
        string originSource,
        string ownerAccount)
    {
        if (!_rulesByKey.TryGetValue(capKey, out var rule))
        {
            return new MintResult(false, null, $"Supply Cap desconhecido: '{capKey}'.");
        }

        if (rule.AllowedOrigins.Count > 0 && !rule.AllowedOrigins.Contains(originSource, StringComparer.OrdinalIgnoreCase))
        {
            return new MintResult(false, null, $"Origem '{originSource}' não permitida para o cap '{capKey}'. Apenas in-game ({string.Join(", ", rule.AllowedOrigins)}).");
        }

        lock (_mintLock)
        {
            var snapshot = GetCapSnapshotUnsafe(rule);
            if (_config.Enabled && snapshot.RemainingSlots <= 0)
            {
                return new MintResult(false, null, $"Supply Cap atingido para '{capKey}' ({snapshot.ActiveCount}/{snapshot.EffectiveMaxSupply}).");
            }

            var now = DateTimeOffset.UtcNow;
            var record = new TrackedItemRecord
            {
                ItemUuid = Guid.NewGuid(),
                CapKey = rule.CapKey,
                ItemGroup = itemGroup,
                ItemNumber = itemNumber,
                ItemLevel = itemLevel,
                OriginSource = originSource,
                CurrentOwnerAccount = ownerAccount,
                CurrentContainer = "Inventory",
                Status = TrackedItemStatus.Active,
                MintedAtUtc = now,
                UpdatedAtUtc = now,
            };

            _items[record.ItemUuid] = record;
            AppendEvent(record.ItemUuid, "Minted", null, ownerAccount, originSource);
            return new MintResult(true, record, null);
        }
    }

    public bool LockInEscrow(Guid itemUuid, string ownerAccount, string escrowTradeId)
    {
        lock (_mintLock)
        {
            if (!_items.TryGetValue(itemUuid, out var item))
            {
                return false;
            }

            if (item.Status != TrackedItemStatus.Active || !string.Equals(item.CurrentOwnerAccount, ownerAccount, StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            item.Status = TrackedItemStatus.EscrowLocked;
            item.CurrentContainer = "EscrowCustody";
            item.UpdatedAtUtc = DateTimeOffset.UtcNow;
            AppendEvent(itemUuid, "EscrowLocked", ownerAccount, "ESCROW_VAULT", escrowTradeId);
            return true;
        }
    }

    public bool ReleaseFromEscrow(Guid itemUuid, string newOwnerAccount, string escrowTradeId)
    {
        lock (_mintLock)
        {
            if (!_items.TryGetValue(itemUuid, out var item) || item.Status != TrackedItemStatus.EscrowLocked)
            {
                return false;
            }

            var previousOwner = item.CurrentOwnerAccount;
            item.CurrentOwnerAccount = newOwnerAccount;
            item.CurrentContainer = "Vault";
            item.Status = TrackedItemStatus.Active;
            item.UpdatedAtUtc = DateTimeOffset.UtcNow;
            AppendEvent(itemUuid, "EscrowReleased", previousOwner, newOwnerAccount, escrowTradeId);
            return true;
        }
    }

    public bool DestroyItem(Guid itemUuid, string reason)
    {
        lock (_mintLock)
        {
            if (!_items.TryGetValue(itemUuid, out var item) || item.Status == TrackedItemStatus.Destroyed)
            {
                return false;
            }

            item.Status = TrackedItemStatus.Destroyed;
            item.CurrentContainer = "Destroyed";
            item.UpdatedAtUtc = DateTimeOffset.UtcNow;
            _destroyedByCap.AddOrUpdate(item.CapKey, 1, (_, current) => current + 1);
            AppendEvent(itemUuid, "Destroyed", item.CurrentOwnerAccount, null, reason);
            return true;
        }
    }

    /// <summary>
    /// Executa varredura anti-dupe: se o mesmo UUID aparecer em mais de 1 contêiner/conta simultaneamente,
    /// coloca o item em quarentena imediata e registra incidente crítico.
    /// </summary>
    public IReadOnlyList<DupeIncident> ScanForDuplicates(IEnumerable<DupeScanObservation> observations)
    {
        var grouped = observations.GroupBy(o => o.ItemUuid);
        var detected = new List<DupeIncident>();

        lock (_mintLock)
        {
            foreach (var group in grouped)
            {
                var list = group.ToList();
                if (list.Count <= 1)
                {
                    continue;
                }

                if (_items.TryGetValue(group.Key, out var item))
                {
                    item.Status = TrackedItemStatus.Quarantined;
                    item.CurrentContainer = "Quarantined";
                    item.UpdatedAtUtc = DateTimeOffset.UtcNow;
                    AppendEvent(group.Key, "DupeQuarantined", item.CurrentOwnerAccount, "QUARANTINE", $"Occurrences={list.Count}");
                }

                var incident = new DupeIncident(
                    Interlocked.Increment(ref _incidentSeq),
                    group.Key,
                    list.Select(x => x.Account).Distinct().ToList(),
                    list.Select(x => x.Container).ToList(),
                    "ItemQuarantinedAndAccountsFlagged",
                    DateTimeOffset.UtcNow);

                _dupeIncidents.Enqueue(incident);
                detected.Add(incident);
            }
        }

        return detected;
    }

    public IReadOnlyList<SupplyCapSnapshot> GetAllCapSnapshots()
    {
        lock (_mintLock)
        {
            return _config.Caps.Select(GetCapSnapshotUnsafe).ToList();
        }
    }

    public TrackedItemRecord? GetItem(Guid itemUuid) => _items.TryGetValue(itemUuid, out var item) ? item : null;

    public IReadOnlyList<TrackedItemRecord> GetAllItems() => _items.Values.OrderByDescending(i => i.MintedAtUtc).ToList();

    public IReadOnlyList<ItemCustodyEvent> GetCustodyHistory(Guid itemUuid) =>
        _history.TryGetValue(itemUuid, out var events) ? events.ToList() : Array.Empty<ItemCustodyEvent>();

    public IReadOnlyList<DupeIncident> GetDupeIncidents() => _dupeIncidents.ToList();

    private SupplyCapSnapshot GetCapSnapshotUnsafe(SupplyCapRule rule)
    {
        var active = _items.Values.Count(i =>
            string.Equals(i.CapKey, rule.CapKey, StringComparison.OrdinalIgnoreCase) &&
            i.Status is TrackedItemStatus.Active or TrackedItemStatus.EscrowLocked);

        var destroyed = _destroyedByCap.GetValueOrDefault(rule.CapKey, 0);
        // Reabertura parcial controlada: cada destruição reabre somente uma fração do teto,
        // mantendo escassez deflacionária ao longo da temporada.
        var permanentBurn = (int)Math.Floor(destroyed * (1.0 - (rule.ReopenOnDestroyPct / 100.0)));
        var effectiveMax = Math.Max(0, rule.MaxActiveSupply - permanentBurn);
        var remaining = Math.Max(0, effectiveMax - active);

        return new SupplyCapSnapshot(rule.CapKey, rule.DisplayName, rule.MaxActiveSupply, effectiveMax, active, destroyed, remaining);
    }

    private void AppendEvent(Guid itemUuid, string eventType, string? fromAccount, string? toAccount, string? referenceId)
    {
        var list = _history.GetOrAdd(itemUuid, _ => new List<ItemCustodyEvent>());
        var prevHash = list.Count == 0 ? "GENESIS" : list[^1].EventHash;
        var seq = Interlocked.Increment(ref _eventSeq);
        var now = DateTimeOffset.UtcNow;

        var payload = $"{seq}|{itemUuid}|{eventType}|{fromAccount}|{toAccount}|{referenceId}|{prevHash}|{now.ToUnixTimeMilliseconds()}";
        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(payload))).ToLowerInvariant();

        list.Add(new ItemCustodyEvent(seq, itemUuid, eventType, fromAccount, toAccount, referenceId, prevHash, hash, now));
    }
}
