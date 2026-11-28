public static class GameRules
{
    public const int MaxGauge = 100;

    public static int ClampGauge(int v)
    {
        if (v < 0) return 0;
        if (v > MaxGauge) return MaxGauge;
        return v;
    }

    public static bool IsGameOver(int money, int reputation)
    {
        return money <= 0 || reputation <= 0;
    }

    public static (int money, int reputation, int suspicion) ApplyDeltas(int money, int reputation, int suspicion, int dm, int dr, int ds)
    {
        return (ClampGauge(money + dm), ClampGauge(reputation + dr), ClampGauge(suspicion + ds));
    }
}
