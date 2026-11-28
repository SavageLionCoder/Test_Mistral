using NUnit.Framework;

public class GameRulesTests
{
    [Test]
    public void ClampGauge_LimitsToRange()
    {
        Assert.AreEqual(0, GameRules.ClampGauge(-5));
        Assert.AreEqual(100, GameRules.ClampGauge(150));
        Assert.AreEqual(50, GameRules.ClampGauge(50));
    }

    [Test]
    public void IsGameOver_WhenMoneyOrReputationHitsZero()
    {
        Assert.IsTrue(GameRules.IsGameOver(0, 50));
        Assert.IsTrue(GameRules.IsGameOver(50, 0));
        Assert.IsFalse(GameRules.IsGameOver(50, 50));
    }

    [Test]
    public void ApplyDeltas_AppliesAndClamps()
    {
        var r = GameRules.ApplyDeltas(95, 5, 0, 10, -10, 0);
        Assert.AreEqual(100, r.money);
        Assert.AreEqual(0, r.reputation);
        Assert.AreEqual(0, r.suspicion);
    }
}
