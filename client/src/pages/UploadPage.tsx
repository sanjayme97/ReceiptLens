import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { parseImage } from "../api";

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function pickFile(f: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(f);
    setPreviewUrl(f ? URL.createObjectURL(f) : null);
    setError(null);
  }

  async function handleParse() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const result = await parseImage(file);
      navigate("/review/new", { state: result });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to parse receipt");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="upload">
      <h2>Upload a receipt</h2>
      <p className="muted">JPG or PNG, up to 8 MB.</p>

      <label className="dropzone">
        <input
          type="file"
          accept="image/jpeg,image/png"
          onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
          disabled={busy}
        />
        {previewUrl ? (
          <div className="preview-wrap">
            <img src={previewUrl} alt="preview" className={busy ? "preview-dimmed" : undefined} />
            {busy && <div className="preview-spinner" />}
          </div>
        ) : (
          <span>Click to choose an image</span>
        )}
      </label>

      {error && (
        <div className="card error">
          <p>{error}</p>
        </div>
      )}

      <div className="actions">
        <button
          className="btn btn-primary"
          onClick={handleParse}
          disabled={!file || busy}
        >
          {busy ? "Parsing receipt…" : "Parse with LLM"}
        </button>
        {busy && (
          <span className="muted">
            Sending image to the model. This usually takes a few seconds.
          </span>
        )}
      </div>
    </div>
  );
}
