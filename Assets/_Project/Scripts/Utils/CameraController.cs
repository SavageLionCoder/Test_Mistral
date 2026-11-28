using System.Collections;
using UnityEngine;

public class CameraController : MonoBehaviour
{
    public static CameraController Instance { get; private set; }

    private Camera cam;
    private float baseSize = 6.5f;
    private Coroutine zoomCo;

    private void Awake()
    {
        Instance = this;
        cam = GetComponent<Camera>();
        if (cam == null) cam = gameObject.AddComponent<Camera>();
        cam.orthographic = true;
        cam.orthographicSize = baseSize;
        cam.backgroundColor = new Color(0.12f, 0.16f, 0.3f);
        transform.position = new Vector3(0f, 0.5f, -10f);
    }

    public void ZoomTo(Vector3 worldPos, float size)
    {
        if (zoomCo != null) StopCoroutine(zoomCo);
        zoomCo = StartCoroutine(ZoomRoutine(worldPos, size));
    }

    public void ResetZoom()
    {
        ZoomTo(new Vector3(0f, 0.5f, -10f), baseSize);
    }

    private IEnumerator ZoomRoutine(Vector3 targetPos, float targetSize)
    {
        while (Mathf.Abs(cam.orthographicSize - targetSize) > 0.01f)
        {
            float k = Time.unscaledDeltaTime * 5f;
            cam.orthographicSize = Mathf.Lerp(cam.orthographicSize, targetSize, k);
            var p = transform.position;
            transform.position = new Vector3(
                Mathf.Lerp(p.x, targetPos.x, k),
                Mathf.Lerp(p.y, targetPos.y, k),
                -10f);
            yield return null;
        }
    }
}
