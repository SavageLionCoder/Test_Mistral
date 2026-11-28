using UnityEngine;

public class TimeSystem : MonoBehaviour
{
    private float timer;
    public bool isRaining;

    public float DayProgress => timer / GameConfig.DayDurationSeconds;
    public bool IsNight => DayProgress > 0.6f;

    private void Update()
    {
        var gm = GameManager.Instance;
        if (gm == null || gm.IsGameOver || gm.isPaused) return;
        timer += Time.deltaTime;
        if (timer >= GameConfig.DayDurationSeconds)
        {
            timer = 0f;
            isRaining = Random.value < 0.3f;
            gm.NextDay();
        }
    }
}
