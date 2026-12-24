export default function FooterScenicBand() {
  return (
    <div className="footer-scenic-band" aria-hidden="true">
      <picture>
        <source media="(max-width: 767px)" srcSet="/images/footer-himalaya-mobile.webp" />
        <img
          src="/images/footer-himalaya.webp"
          alt=""
          width={1920}
          height={640}
          loading="lazy"
          decoding="async"
          className="footer-scenic-img"
        />
      </picture>

      <div className="footer-plane-track">
        <img
          src="/images/footer-plane.webp"
          alt=""
          width={128}
          height={44}
          loading="lazy"
          decoding="async"
          className="footer-plane"
        />
      </div>
    </div>
  );
}
