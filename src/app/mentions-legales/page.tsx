export default function LegalNoticePage() {
  return (
    <article className="legal-page">
      <div className="legal-container">
        <span className="section-subtitle">Angaben zum Anbieter</span>
        <h1 className="legal-title">Impressum</h1>
        <p className="legal-intro">
          Hier finden Sie die Angaben zum Anbieter und die Nutzungsbedingungen
          des Online-Shops.
        </p>

        <section className="legal-section">
          <h2>Anbieter und Verantwortlicher</h2>
          <p>
            holzvanta
            <br />
            Adresse: Avenida de la Constitución, 344, 08860 Castelldefels,
            Deutschland
            <br />
            E-Mail: info@holzvanta.de 
            <br />
            Telefon: +49 1525 5651207
          </p>
          <p>
            Vor der endgültigen Veröffentlichung muss der Verantwortliche die
            Rechtsform des Unternehmens, die Registrierungsnummer und
            gegebenenfalls die Umsatzsteuer-Identifikationsnummer ergänzen.
          </p>
        </section>
        <section className="legal-section">
          <h2>Hosting-Anbieter</h2>
          <p>
            Der Verantwortliche muss den Namen und die Geschäftsanschrift des
            Hosting-Anbieters anhand der von diesem bereitgestellten Angaben
            aufführen.
          </p>
        </section>
        <section className="legal-section">
          <h2>Urheber- und Schutzrechte</h2>
          <p>
            Texte, Bilder, Marken, Logos und andere Inhalte dieser Website sind
            urheber- und kennzeichenrechtlich geschützt. Eine Vervielfältigung
            oder Nutzung ohne Genehmigung ist nicht gestattet.
          </p>
        </section>
        <section className="legal-section">
          <h2>Verfügbarkeit und Haftung</h2>
          <p>
            holzvanta bemüht sich um korrekte und aktuelle Informationen.
            Dennoch können Fehler oder vorübergehende Unterbrechungen des
            Dienstes auftreten. Externe Links bedeuten nicht, dass wir uns die
            Inhalte Dritter zu eigen machen.
          </p>
        </section>
        <p className="legal-updated">
          Letzte Aktualisierung: 17. September 2026
        </p>
      </div>
    </article>
  );
}
