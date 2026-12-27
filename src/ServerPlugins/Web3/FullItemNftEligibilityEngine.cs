using System.Text.Json;
using ServerPlugins.Registry;

namespace ServerPlugins.Web3;

public sealed class NftFullCatalogConfig
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
    };

    public string ProjectName { get; init; } = "Future Mu";
    public string Network { get; init; } = "solana-devnet";
    public NftTokenPolicy Token { get; init; } = new();
    public NftBridgePolicy NftPolicy { get; init; } = new();
    public Dictionary<string, FullQualificationProfile> FullQualificationProfiles { get; init; } = new(StringComparer.OrdinalIgnoreCase);
    public List<NftEligibleCategory> EligibleCategories { get; init; } = new();

    public static NftFullCatalogConfig LoadFromFile(string path)
    {
        if (!File.Exists(path))
        {
            throw new FileNotFoundException($"Catálogo NFT FULL não encontrado: {path}", path);
        }

        return JsonSerializer.Deserialize<NftFullCatalogConfig>(File.ReadAllText(path), JsonOptions)
            ?? throw new InvalidOperationException("Falha ao carregar nft-full-catalog.json.");
    }
}

public sealed class NftTokenPolicy
{
    public string Name { get; init; } = string.Empty;
    public string Symbol { get; init; } = "VR";
    public int Decimals { get; init; } = 6;
    public bool AntiP2W { get; init; }
    public List<string> AllowedUtilities { get; init; } = new();
    public List<string> ForbiddenUtilities { get; init; } = new();
}

public sealed class NftBridgePolicy
{
    public bool OnlyFullItemsEligible { get; init; }
    public bool MintOnlyFromInGameOrigin { get; init; }
    public bool RequireTrackedItemUuid { get; init; }
    public bool RequireAccountOfflineForBridge { get; init; }
    public string CollectionName { get; init; } = string.Empty;
}

public sealed class FullQualificationProfile
{
    public string Description { get; init; } = string.Empty;
    public int MinLevel { get; init; }
    public int MinLifeOption { get; init; }
    public bool RequireLuck { get; init; }
    public bool RequireSkillIfSupported { get; init; }
    public int MinExcellentOptions { get; init; }
    public bool RequireOption380 { get; init; }
    public int MinSocketCount { get; init; }
    public string? RequiredSpecialOption { get; init; }
}

public sealed class NftEligibleCategory
{
    public string CategoryKey { get; init; } = string.Empty;
    public string DisplayName { get; init; } = string.Empty;
    public string Profile { get; init; } = string.Empty;
    public string Tier { get; init; } = string.Empty;
    public string? SupplyCapKey { get; init; }
    public List<NftEligibleItem>? Items { get; init; }
    public List<NftEligibleSet>? Sets { get; init; }
}

public sealed class NftEligibleSet
{
    public short Number { get; init; }
    public string Name { get; init; } = string.Empty;
    public List<byte> Groups { get; init; } = new();
    public List<string> Classes { get; init; } = new();
}

public sealed class NftEligibleItem
{
    public byte Group { get; init; }
    public short Number { get; init; }
    public string Name { get; init; } = string.Empty;
    public List<string>? Classes { get; init; }
}

public sealed class TokenomicsVrConfig
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
    };

    public string ProjectName { get; init; } = "Future Mu";
    public string SeasonCode { get; init; } = "S1-LAUNCH";
    public string Network { get; init; } = "solana-devnet";
    public TokenomicsTokenSpec Token { get; init; } = new();
    public TokenomicsAntiP2WSpec AntiP2W { get; init; } = new();
    public TokenomicsFeesSpec Fees { get; init; } = new();
    public List<TokenomicsAllocationBucket> Allocation { get; init; } = new();

    public static TokenomicsVrConfig LoadFromFile(string path)
    {
        if (!File.Exists(path))
        {
            throw new FileNotFoundException($"Arquivo tokenomics-vr.json não encontrado: {path}", path);
        }

        return JsonSerializer.Deserialize<TokenomicsVrConfig>(File.ReadAllText(path), JsonOptions)
            ?? throw new InvalidOperationException("Falha ao carregar tokenomics-vr.json.");
    }
}

public sealed class TokenomicsTokenSpec
{
    public string Name { get; init; } = string.Empty;
    public string Symbol { get; init; } = "VR";
    public int Decimals { get; init; } = 6;
    public long FixedMaxSupply { get; init; }
    public long MonsterDropEmission { get; init; }
    public bool MintAuthorityRevokedOnMainnet { get; init; }
}

public sealed class TokenomicsAntiP2WSpec
{
    public bool DirectPowerItemSaleForbidden { get; init; }
    public bool ExpOrDropBoostForbidden { get; init; }
    public bool StatBoostForbidden { get; init; }
    public bool OnlyFullInGameItemsEligibleForNft { get; init; }
    public bool NonFullItemsAlwaysOffChain { get; init; }
}

public sealed class TokenomicsFeesSpec
{
    public double MarketplaceP2PPercent { get; init; }
    public MarketplaceFeeSplitSpec MarketplaceSplit { get; init; } = new();
    public long NftBridgeMintFlatVr { get; init; }
    public MintFeeSplitSpec NftBridgeMintSplit { get; init; } = new();
    public int CosmeticsStoreVrDiscountPct { get; init; }
}

public sealed class MarketplaceFeeSplitSpec
{
    public int TreasuryPct { get; init; }
    public int ValidatorsPct { get; init; }
    public int EventsPrizePoolPct { get; init; }
    public int BurnPct { get; init; }
}

public sealed class MintFeeSplitSpec
{
    public int BurnPct { get; init; }
    public int TreasuryPct { get; init; }
}

public sealed class TokenomicsAllocationBucket
{
    public string Key { get; init; } = string.Empty;
    public string Label { get; init; } = string.Empty;
    public int Percent { get; init; }
    public long AmountVr { get; init; }
    public string VestingRule { get; init; } = string.Empty;
}

public sealed record NftCandidateItem(
    Guid ItemUuid,
    byte ItemGroup,
    short ItemNumber,
    int Level,
    int LifeOption,
    bool HasLuck,
    bool SupportsSkill,
    bool HasSkill,
    int ExcellentOptionCount,
    bool HasOption380,
    int SocketCount,
    string? SpecialOption,
    string OriginSource,
    TrackedItemStatus Status,
    bool IsAccountOffline);

public sealed record NftEligibilityResult(
    bool IsEligible,
    string? RejectionReason,
    string? CategoryKey,
    string? ItemName,
    string? QualificationProfile,
    string? Tier);

public sealed record FeeSplitResult(
    long GrossFeeVrMicro,
    long TreasuryVrMicro,
    long ValidatorsVrMicro,
    long EventsPrizePoolVrMicro,
    long BurnVrMicro);

public sealed class FullItemNftEligibilityEngine
{
    private static readonly HashSet<string> AllowedInGameOrigins = new(StringComparer.OrdinalIgnoreCase)
    {
        "BossDrop",
        "MonsterDrop",
        "EventReward",
        "ChaosMachine",
        "QuestReward",
    };

    private readonly NftFullCatalogConfig _catalog;
    private readonly TokenomicsVrConfig _tokenomics;
    private readonly Dictionary<(byte Group, short Number), (NftEligibleCategory Category, NftEligibleItem Item)> _lookup;

    public FullItemNftEligibilityEngine(NftFullCatalogConfig catalog, TokenomicsVrConfig tokenomics)
    {
        _catalog = catalog ?? throw new ArgumentNullException(nameof(catalog));
        _tokenomics = tokenomics ?? throw new ArgumentNullException(nameof(tokenomics));
        _lookup = new Dictionary<(byte, short), (NftEligibleCategory, NftEligibleItem)>();

        foreach (var category in _catalog.EligibleCategories)
        {
            if (category.Items is not null)
            {
                foreach (var item in category.Items)
                {
                    _lookup[(item.Group, item.Number)] = (category, item);
                }
            }

            if (category.Sets is not null)
            {
                foreach (var set in category.Sets)
                {
                    foreach (var group in set.Groups)
                    {
                        var pieceLabel = group switch
                        {
                            7 => "Helm",
                            8 => "Armor",
                            9 => "Pants",
                            10 => "Gloves",
                            11 => "Boots",
                            _ => $"Group{group}",
                        };
                        _lookup[(group, set.Number)] = (
                            category,
                            new NftEligibleItem
                            {
                                Group = group,
                                Number = set.Number,
                                Name = $"{set.Name} {pieceLabel}",
                                Classes = set.Classes,
                            });
                    }
                }
            }
        }
    }

    public int TotalEligibleSkus => _lookup.Count;

    public void ValidateInvariants()
    {
        if (!_catalog.Token.AntiP2W || !_tokenomics.AntiP2W.DirectPowerItemSaleForbidden ||
            !_tokenomics.AntiP2W.ExpOrDropBoostForbidden || !_tokenomics.AntiP2W.StatBoostForbidden)
        {
            throw new InvalidOperationException("Violação de invariante Anti-P2W detectada na configuração Web3.");
        }

        if (!_catalog.NftPolicy.OnlyFullItemsEligible || !_catalog.NftPolicy.MintOnlyFromInGameOrigin ||
            !_catalog.NftPolicy.RequireTrackedItemUuid || !_catalog.NftPolicy.RequireAccountOfflineForBridge)
        {
            throw new InvalidOperationException("Política estrita de NFT FULL anti-dupe violada.");
        }

        if (_tokenomics.Token.MonsterDropEmission != 0 || _tokenomics.Token.FixedMaxSupply <= 0)
        {
            throw new InvalidOperationException("Token $VR exige oferta máxima fixa e zero emissão por monstros.");
        }

        var mp = _tokenomics.Fees.MarketplaceSplit;
        if (mp.TreasuryPct + mp.ValidatorsPct + mp.EventsPrizePoolPct + mp.BurnPct != 100)
        {
            throw new InvalidOperationException("Split de taxa do Marketplace deve somar exatamente 100%.");
        }

        var mint = _tokenomics.Fees.NftBridgeMintSplit;
        if (mint.BurnPct + mint.TreasuryPct != 100)
        {
            throw new InvalidOperationException("Split de taxa de Mint deve somar exatamente 100%.");
        }

        if (_tokenomics.Allocation.Sum(b => b.Percent) != 100 ||
            _tokenomics.Allocation.Sum(b => b.AmountVr) != _tokenomics.Token.FixedMaxSupply)
        {
            throw new InvalidOperationException("Alocação do Token $VR deve somar exatamente 100% da oferta fixa.");
        }
    }

    public NftEligibilityResult EvaluateItem(NftCandidateItem candidate)
    {
        if (_catalog.NftPolicy.RequireAccountOfflineForBridge && !candidate.IsAccountOffline)
        {
            return Reject("Conta deve estar OFFLINE para converter item FULL em NFT (proteção anti-dupe).");
        }

        if (_catalog.NftPolicy.RequireTrackedItemUuid && candidate.ItemUuid == Guid.Empty)
        {
            return Reject("Item sem UUID válido no registry.tracked_items não pode ser mintado.");
        }

        if (candidate.Status != TrackedItemStatus.Active)
        {
            return Reject($"Item em estado '{candidate.Status}' não está disponível para lock/mint.");
        }

        if (_catalog.NftPolicy.MintOnlyFromInGameOrigin && !AllowedInGameOrigins.Contains(candidate.OriginSource))
        {
            return Reject($"Origem '{candidate.OriginSource}' proibida (Anti-P2W: somente itens obtidos in-game).");
        }

        if (!_lookup.TryGetValue((candidate.ItemGroup, candidate.ItemNumber), out var entry))
        {
            return Reject($"Item ({candidate.ItemGroup}:{candidate.ItemNumber}) não faz parte do catálogo de itens FULL elegíveis a NFT.");
        }

        if (!_catalog.FullQualificationProfiles.TryGetValue(entry.Category.Profile, out var profile))
        {
            return Reject($"Perfil de qualificação '{entry.Category.Profile}' não configurado.");
        }

        if (candidate.Level < profile.MinLevel)
        {
            return Reject($"Nível insuficiente: +{candidate.Level} (exigido +{profile.MinLevel} FULL).");
        }

        if (candidate.LifeOption < profile.MinLifeOption)
        {
            return Reject($"Adicional Life insuficiente: +{candidate.LifeOption} (exigido +{profile.MinLifeOption}).");
        }

        if (profile.RequireLuck && !candidate.HasLuck)
        {
            return Reject("Item FULL exige Luck.");
        }

        if (profile.RequireSkillIfSupported && candidate.SupportsSkill && !candidate.HasSkill)
        {
            return Reject("Item FULL exige Skill.");
        }

        if (candidate.ExcellentOptionCount < profile.MinExcellentOptions)
        {
            return Reject($"Opções Excellent insuficientes: {candidate.ExcellentOptionCount}/{profile.MinExcellentOptions}.");
        }

        if (profile.RequireOption380 && !candidate.HasOption380)
        {
            return Reject("Item 380 FULL exige Opção 380 PvP ativa.");
        }

        if (candidate.SocketCount < profile.MinSocketCount)
        {
            return Reject($"Sockets insuficientes: {candidate.SocketCount}/{profile.MinSocketCount}.");
        }

        if (!string.IsNullOrWhiteSpace(profile.RequiredSpecialOption) &&
            !string.Equals(candidate.SpecialOption, profile.RequiredSpecialOption, StringComparison.OrdinalIgnoreCase))
        {
            return Reject($"Opção especial obrigatória ausente: '{profile.RequiredSpecialOption}'.");
        }

        return new NftEligibilityResult(
            IsEligible: true,
            RejectionReason: null,
            CategoryKey: entry.Category.CategoryKey,
            ItemName: entry.Item.Name,
            QualificationProfile: entry.Category.Profile,
            Tier: entry.Category.Tier);
    }

    public FeeSplitResult CalculateMarketplaceFeeSplit(long grossTradeVrMicro)
    {
        if (grossTradeVrMicro <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(grossTradeVrMicro));
        }

        long grossFee = (long)Math.Round(grossTradeVrMicro * (_tokenomics.Fees.MarketplaceP2PPercent / 100.0), MidpointRounding.AwayFromZero);
        if (grossFee <= 0)
        {
            grossFee = 1;
        }

        var s = _tokenomics.Fees.MarketplaceSplit;
        long validators = grossFee * s.ValidatorsPct / 100;
        long eventsPool = grossFee * s.EventsPrizePoolPct / 100;
        long burn = grossFee * s.BurnPct / 100;
        long treasury = grossFee - validators - eventsPool - burn;

        return new FeeSplitResult(grossFee, treasury, validators, eventsPool, burn);
    }

    public FeeSplitResult CalculateMintFeeSplit(long? overrideMintFeeVrMicro = null)
    {
        long scale = (long)Math.Pow(10, _tokenomics.Token.Decimals);
        long grossFee = overrideMintFeeVrMicro ?? (_tokenomics.Fees.NftBridgeMintFlatVr * scale);
        if (grossFee <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(overrideMintFeeVrMicro));
        }

        var s = _tokenomics.Fees.NftBridgeMintSplit;
        long burn = grossFee * s.BurnPct / 100;
        long treasury = grossFee - burn;

        return new FeeSplitResult(grossFee, treasury, 0, 0, burn);
    }

    private static NftEligibilityResult Reject(string reason) =>
        new(false, reason, null, null, null, null);
}
