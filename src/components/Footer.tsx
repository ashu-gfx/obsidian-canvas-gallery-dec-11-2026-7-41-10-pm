interface FooterProps {
  onTogglePane: () => void;
}

export function Footer({ onTogglePane }: FooterProps) {
  return (
    <footer className="footer">
      <div className="coordinates-section">
        <p>34.0522° N, 118.2437° W</p>
      </div>
      <div className="links-section">
        <p>
          Press{" "}
          <button
            type="button"
            className="key-hint"
            onClick={onTogglePane}
            aria-label="Toggle Gallery Settings panel"
          >
            H
          </button>{" "}
          to toggle panel
        </p>
      </div>
      <div className="info-section">
        <p>Est. 2025 • Summer Days</p>
      </div>
    </footer>
  );
}
