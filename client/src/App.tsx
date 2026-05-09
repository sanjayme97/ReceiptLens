import { Link, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage";
import UploadPage from "./pages/UploadPage";
import ReviewPage from "./pages/ReviewPage";

export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="brand">
          ReceiptLens
        </Link>
        <nav>
          <Link to="/upload" className="btn btn-primary">
            + Upload receipt
          </Link>
        </nav>
      </header>
      <main className="app-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/review/new" element={<ReviewPage mode="new" />} />
          <Route path="/review/:id" element={<ReviewPage mode="existing" />} />
        </Routes>
      </main>
      <footer className="app-footer">
        <span>Single-user local demo · receipts stored in JSON file</span>
      </footer>
    </div>
  );
}
