export function HeaderPartnerMark() {
  return (
    <a
      className="header-partner"
      href="https://bottlehoundapp.com"
      rel="noreferrer"
      title="Bottle Hound"
    >
      <span className="header-partner-text">by Bottle Hound</span>
      <img
        src="/brand/bottlehound-bear-96.png"
        alt="Bottle Hound Bear logo"
        width={40}
        height={40}
        className="header-partner-logo"
      />
    </a>
  );
}