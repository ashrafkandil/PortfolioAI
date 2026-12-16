import { useSiteData } from '../hooks/useSiteData';
import Footer from './Footer';
import './Entrance.css';

export default function Entrance() {
  const { data } = useSiteData();

  return (
    <div className="entrance">
      <header className="entrance-header">
        <div className="entrance-wordmark">
          <span className="entrance-mark" aria-hidden="true">AK</span>
          <span>Ashraf Kandil</span>
        </div>
      </header>

      <main className="entrance-main" id="main">
        <section className="entrance-hero" aria-labelledby="entrance-title">
          <div className="entrance-copy">
            <p className="entrance-kicker">Software engineering · Architecture · AI</p>
            <h1 id="entrance-title">Engineering systems.<br /><span>Designing intelligence.</span></h1>
            <p className="entrance-summary">
              A career building enterprise software, platforms and intelligent products.
            </p>
            <div className="entrance-actions">
              <a className="entrance-button entrance-button-primary" href="/portfolio/#/home">
                View portfolio <span aria-hidden="true">→</span>
              </a>
              <a className="entrance-button entrance-button-secondary" href="/journey/">
                Explore my journey <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>

          <div className="entrance-visual">
            <div className="entrance-portrait-frame">
              <img src="/images/Me_1.png" alt="Ashraf Kandil" width="800" height="1067" fetchPriority="high" />
            </div>
          </div>
        </section>

        {data?.profile.engineeringPhilosophy?.trim() && (
          <section className="entrance-philosophy" aria-labelledby="philosophy-title">
            <figure className="entrance-philosophy-card">
              <h2 id="philosophy-title">My engineering philosophy</h2>
              <span className="entrance-philosophy-mark" aria-hidden="true">“</span>
              <blockquote>
                <p>{data.profile.engineeringPhilosophy}</p>
              </blockquote>
              <figcaption>— {data.profile.name}</figcaption>
            </figure>
          </section>
        )}
      </main>
      {data && <Footer profile={data.profile} social={data.social} />}
    </div>
  );
}
