import { MENU_CATEGORIES, type PortfolioCategory } from "../data/galleryData";

interface HeaderProps {
  activeCategory: PortfolioCategory;
  onSelectCategory: (category: PortfolioCategory) => void;
  onResetView: () => void;
}

export function Header({
  activeCategory,
  onSelectCategory,
  onResetView,
}: HeaderProps) {
  return (
    <header className="header">
      <div className="nav-section">
        <button
          type="button"
          className="logo-container"
          onClick={onResetView}
          aria-label="Reset gallery view to origin"
          title="Reset View"
        >
          <div className="logo-circles">
            <div className="circle circle-1" />
            <div className="circle circle-2" />
          </div>
        </button>
      </div>

      <nav className="values-section" aria-label="Portfolio categories">
        <h3>+Menu</h3>
        <ul>
          {MENU_CATEGORIES.map((item) => {
            const isActive = activeCategory === item.value;
            return (
              <li key={item.value}>
                <button
                  type="button"
                  className={`editorial-link${isActive ? " is-active" : ""}`}
                  onClick={() => onSelectCategory(item.value)}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="location-section">
        <h3>+Location</h3>
        <p>6357 Selma Ave</p>
        <p>Los Angeles</p>
        <p>CA 90028</p>
      </div>

      <div className="contact-section">
        <h3>+Get In Touch</h3>
        <p>(310) 456-7890</p>
        <p>
          <a className="editorial-link" href="mailto:hi@filip.fyi">
            hi@filip.fyi
          </a>
        </p>
      </div>

      <div className="social-section">
        <h3>+Social</h3>
        <ul>
          <li>
            <a
              className="editorial-link"
              href="https://instagram.com/filipz__"
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram
            </a>
          </li>
          <li>
            <a
              className="editorial-link"
              href="https://x.com/filipz"
              target="_blank"
              rel="noopener noreferrer"
            >
              X / Twitter
            </a>
          </li>
          <li>
            <a
              className="editorial-link"
              href="https://linkedin.com/in/filipzrnzevic"
              target="_blank"
              rel="noopener noreferrer"
            >
              LinkedIn
            </a>
          </li>
        </ul>
      </div>
    </header>
  );
}
