// Chiffres qui défilent : NumberFlow (MIT). Le texte écrit dans la balise reste lisible si ce fichier manque.
import NumberFlow from "number-flow";
class Chiffre extends NumberFlow {
  connectedCallback() { if (super.connectedCallback) super.connectedCallback(); this.accorder(); }
  accorder() {
    var n = parseFloat(this.dataset.n), pct = this.dataset.t === "pct", d = pct ? 1 : 2;
    if (!isFinite(n)) return;
    this.locales = "fr-FR"; this.format = { minimumFractionDigits: d, maximumFractionDigits: d };
    this.numberSuffix = pct ? " %" : " €";
    this.transformTiming = { duration: 450, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };
    this.opacityTiming = { duration: 220, easing: "ease-out" };
    this.update(pct ? n * 100 : n);
  }
}
if (!customElements.get("chiffre-defile")) customElements.define("chiffre-defile", Chiffre);
