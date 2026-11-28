using UnityEngine;
using TMPro;

public class Resident : MonoBehaviour
{
    public ResidentData data;
    private TextMeshProUGUI emotionText;
    private Vector3 basePos;
    private float phase;

    public void Init(ResidentData residentData, Vector3 position)
    {
        data = residentData;
        basePos = position;
        transform.position = position;
        phase = Random.value * 10f;

        var sr = gameObject.AddComponent<SpriteRenderer>();
        sr.sprite = ProceduralSprite.Create(48, 64, data != null ? data.color : Color.gray);
        sr.sortingLayerName = "Characters";
        sr.sortingOrder = 0;

        emotionText = UIBuilder.MakeWorldText(transform, "emotion", ":)", 8f, Color.black, new Vector3(0f, 0.55f, 0f), new Vector2(1f, 0.4f));
    }

    private void Update()
    {
        transform.position = basePos + Vector3.up * (Mathf.Sin(Time.time * 2f + phase) * 0.05f);
    }

    public void SetEmotion(string emotion)
    {
        if (emotionText != null) emotionText.text = emotion;
    }
}
