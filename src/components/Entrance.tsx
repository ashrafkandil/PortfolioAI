import { useEffect } from 'react';
import { useSiteData } from '../hooks/useSiteData';
import Footer from './Footer';
import './Entrance.css';

export default function Entrance() {
  const { data, loading, error } = useSiteData();

  useEffect(() => {
    if (!data?.siteMeta) return;
    document.title = data.siteMeta.seoTitle;
    const setMeta = (selector: string, content: string) => {
      const element = document.querySelector<HTMLMetaElement>(selector);
      if (element) element.content = content;
    };
    setMeta('meta[name="description"]', data.siteMeta.seoDescription);
    setMeta('meta[property="og:title"]', data.siteMeta.ogTitle);
    setMeta('meta[property="og:description"]', data.siteMeta.ogDescription);
    setMeta('meta[property="og:url"]', data.siteMeta.ogUrl);
    setMeta('meta[name="theme-color"]', data.siteMeta.themeColor);
  }, [data?.siteMeta]);

  return (
    <div className="entrance">
      <header className="entrance-header">
        <div className="entrance-wordmark">
          <span className="entrance-mark" aria-hidden="true">
            {data?.profile.name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}
          </span>
          {data?.profile.name}
        </div>
      </header>

      <main className="entrance-main" id="main">
        {data ? (
          <section className="entrance-hero" aria-labelledby="entrance-title">
            <div className="entrance-copy">
              <p className="entrance-kicker">{data.profile.role}</p>
              <h1 id="entrance-title">{data.profile.name}</h1>
              <p className="entrance-summary">{data.profile.tagline}</p>
              <div className="entrance-actions">
                <a className="entrance-button entrance-button-primary" href="/portfolio/#/home">
                  View portfolio <span aria-hidden="true">→</span>
                </a>
                <a className="entrance-button entrance-button-secondary" href="/journey/">
                  Explore my journey <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>

            {data.profile.image && (
              <div className="entrance-visual">
                <div className="entrance-portrait-frame">
                  <img src={data.profile.image} alt={data.profile.name} width="800" height="1067" fetchPriority="high" />
                </div>
              </div>
            )}
          </section>
        ) : (
          <p className="data-status" role={error ? 'alert' : 'status'}>
            {error ? `Could not load site data: ${error}` : loading ? 'Loading site data…' : ''}
          </p>
        )}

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
