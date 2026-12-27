using NUnit.Framework;
using ServerPlugins.Registry;
using ServerPlugins.Web3;

namespace PlatformApi.Tests;

[TestFixture]
public sealed class Phase9SolanaWeb3Tests
{
    private static string RepoRoot => Path.GetFullPath(Path.Combine(TestContext.CurrentContext.TestDirectory, "..", "..", "..", "..", ".."));

    private static FullItemNftEligibilityEngine CreateEngineFromRepoConfig()
    {
        var catalog = NftFullCatalogConfig.LoadFromFile(Path.Combine(RepoRoot, "config", "nft-full-catalog.json"));
        var tokenomics = TokenomicsVrConfig.LoadFromFile(Path.Combine(RepoRoot, "config", "tokenomics-vr.json"));
        return new FullItemNftEligibilityEngine(catalog, tokenomics);
    }

    [Test]
    public void RepoConfigs_PassAllAntiP2WAndTokenomicsInvariants()
    {
        var engine = CreateEngineFromRepoConfig();
        Assert.DoesNotThrow(() => engine.ValidateInvariants());
        Assert.That(engine.TotalEligibleSkus, Is.EqualTo(115));
    }

    [Test]
    public void EvaluateItem_AcceptsAllSixFullProfiles()
    {
        var engine = CreateEngineFromRepoConfig();

        var cases = new[]
        {
            // Wing of Storm Lv3 FULL (12:36)
            new NftCandidateItem(Guid.NewGuid(), 12, 36, 15, 28, true, false, false, 4, false, 0, null, "ChaosMachine", TrackedItemStatus.Active, true),
            // Divine Sword of Archangel FULL (0:19)
            new NftCandidateItem(Guid.NewGuid(), 0, 19, 15, 28, true, true, true, 6, false, 0, null, "EventReward", TrackedItemStatus.Active, true),
            // Bone Blade 380 FULL (0:22)
            new NftCandidateItem(Guid.NewGuid(), 0, 22, 15, 28, true, true, true, 6, true, 0, null, "BossDrop", TrackedItemStatus.Active, true),
            // Titan Armor Socket 5S FULL (8:45)
            new NftCandidateItem(Guid.NewGuid(), 8, 45, 15, 28, true, false, false, 0, false, 5, null, "BossDrop", TrackedItemStatus.Active, true),
            // Ring of Ice FULL (13:8)
            new NftCandidateItem(Guid.NewGuid(), 13, 8, 15, 7, false, false, false, 6, false, 0, null, "MonsterDrop", TrackedItemStatus.Active, true),
            // Gold Fenrir (13:37)
            new NftCandidateItem(Guid.NewGuid(), 13, 37, 0, 0, false, false, false, 0, false, 0, "GoldFenrir", "ChaosMachine", TrackedItemStatus.Active, true),
        };

        foreach (var candidate in cases)
        {
            var result = engine.EvaluateItem(candidate);
            Assert.That(result.IsEligible, Is.True, $"Esperado elegível para ({candidate.ItemGroup}:{candidate.ItemNumber}), erro: {result.RejectionReason}");
            Assert.That(result.Tier, Is.Not.Null.And.Not.Empty);
        }
    }

    [Test]
    public void EvaluateItem_RejectsCommonPartialOnlineOrP2WOriginItems()
    {
        var engine = CreateEngineFromRepoConfig();

        // Item comum fora do catálogo (Kris 0:0)
        var common = engine.EvaluateItem(new NftCandidateItem(Guid.NewGuid(), 0, 0, 15, 28, true, true, true, 6, false, 0, null, "MonsterDrop", TrackedItemStatus.Active, true));
        Assert.That(common.IsEligible, Is.False);

        // Bone Blade +13 (não é +15)
        var lowLevel = engine.EvaluateItem(new NftCandidateItem(Guid.NewGuid(), 0, 22, 13, 28, true, true, true, 6, true, 0, null, "BossDrop", TrackedItemStatus.Active, true));
        Assert.That(lowLevel.IsEligible, Is.False);

        // Bone Blade sem 6/6 Exc (apenas 5/6)
        var partialExc = engine.EvaluateItem(new NftCandidateItem(Guid.NewGuid(), 0, 22, 15, 28, true, true, true, 5, true, 0, null, "BossDrop", TrackedItemStatus.Active, true));
        Assert.That(partialExc.IsEligible, Is.False);

        // Bone Blade sem Opção 380 PvP
        var no380 = engine.EvaluateItem(new NftCandidateItem(Guid.NewGuid(), 0, 22, 15, 28, true, true, true, 6, false, 0, null, "BossDrop", TrackedItemStatus.Active, true));
        Assert.That(no380.IsEligible, Is.False);

        // Titan Armor com apenas 4/5 sockets
        var fourSockets = engine.EvaluateItem(new NftCandidateItem(Guid.NewGuid(), 8, 45, 15, 28, true, false, false, 0, false, 4, null, "BossDrop", TrackedItemStatus.Active, true));
        Assert.That(fourSockets.IsEligible, Is.False);

        // Conta ONLINE (risco de dupe)
        var online = engine.EvaluateItem(new NftCandidateItem(Guid.NewGuid(), 12, 36, 15, 28, true, false, false, 4, false, 0, null, "ChaosMachine", TrackedItemStatus.Active, false));
        Assert.That(online.IsEligible, Is.False);

        // Origem WebShop proibida (Anti-P2W)
        var webShop = engine.EvaluateItem(new NftCandidateItem(Guid.NewGuid(), 12, 36, 15, 28, true, false, false, 4, false, 0, null, "WebShop", TrackedItemStatus.Active, true));
        Assert.That(webShop.IsEligible, Is.False);

        // Item já NftLocked
        var alreadyLocked = engine.EvaluateItem(new NftCandidateItem(Guid.NewGuid(), 12, 36, 15, 28, true, false, false, 4, false, 0, null, "ChaosMachine", TrackedItemStatus.NftLocked, true));
        Assert.That(alreadyLocked.IsEligible, Is.False);
    }

    [Test]
    public void FeeSplits_ConserveExactMicroVrSum()
    {
        var engine = CreateEngineFromRepoConfig();

        // Venda de 1.000 $VR -> taxa 5% = 50 $VR = 50_000_000 micro-VR
        var mpSplit = engine.CalculateMarketplaceFeeSplit(1_000_000_000);
        Assert.That(mpSplit.GrossFeeVrMicro, Is.EqualTo(50_000_000));
        Assert.That(mpSplit.TreasuryVrMicro + mpSplit.ValidatorsVrMicro + mpSplit.EventsPrizePoolVrMicro + mpSplit.BurnVrMicro, Is.EqualTo(mpSplit.GrossFeeVrMicro));
        Assert.That(mpSplit.TreasuryVrMicro, Is.EqualTo(15_000_000));
        Assert.That(mpSplit.ValidatorsVrMicro, Is.EqualTo(15_000_000));
        Assert.That(mpSplit.EventsPrizePoolVrMicro, Is.EqualTo(12_500_000));
        Assert.That(mpSplit.BurnVrMicro, Is.EqualTo(7_500_000));

        // Taxa de Mint = 25 $VR -> 12.5 burn / 12.5 treasury
        var mintSplit = engine.CalculateMintFeeSplit();
        Assert.That(mintSplit.GrossFeeVrMicro, Is.EqualTo(25_000_000));
        Assert.That(mintSplit.BurnVrMicro, Is.EqualTo(12_500_000));
        Assert.That(mintSplit.TreasuryVrMicro, Is.EqualTo(12_500_000));
    }
}
