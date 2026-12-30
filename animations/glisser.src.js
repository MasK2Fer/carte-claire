// Glisser une fiche à sa place : dnd kit (MIT). Chargé seulement quand on ouvre la liste.
import { DragDropManager, PointerSensor, PointerActivationConstraints, KeyboardSensor, Accessibility, AutoScroller } from "@dnd-kit/dom";
import { Sortable } from "@dnd-kit/dom/sortable";
window.glisserListe = function (liste, change) {
  var lignes = Array.prototype.slice.call(liste.children), tous = [];
  var nom = function (s) { return s ? s.element.dataset.nom : ""; };
  var place = function (e) { var s = e.operation.source; return s && s.sortable ? s.sortable.index + 1 : ""; };
  var m = new DragDropManager({
    sensors: [PointerSensor.configure({ activationConstraints: [new PointerActivationConstraints.Distance({ value: 3 })] }), KeyboardSensor],
    plugins: function (d) {
      return d.map(function (p) {
        if (p === AutoScroller) return AutoScroller.configure({ acceleration: 10, threshold: { x: 0, y: 0.15 } });
        return p !== Accessibility ? p : Accessibility.configure({
          screenReaderInstructions: { draggable: "Espace pour prendre la fiche, flèches haut et bas pour la déplacer, Espace pour la poser, Échap pour annuler." },
          announcements: {
            dragstart: function (e) { return nom(e.operation.source) + " : fiche prise, place " + place(e) + "."; },
            dragover: function (e) { return "Place " + place(e) + "."; },
            dragend: function (e) { return e.canceled ? "Déplacement annulé." : nom(e.operation.source) + " : place " + place(e) + "."; }
          }
        });
      });
    }
  });
  lignes.forEach(function (el, i) { tous.push(new Sortable({ id: el.dataset.id, index: i, element: el, handle: el.querySelector(".poignee"), transition: { duration: 220, easing: "cubic-bezier(0.16, 1, 0.3, 1)" } }, m)); });
  m.monitor.addEventListener("dragend", function (e) {
    if (e.canceled) return;
    // Les places sont définitives une fois la fiche posée
    setTimeout(function () { change(tous.slice().sort(function (a, b) { return a.index - b.index; }).map(function (s) { return String(s.id); })); }, 0);
  });
  return function () { tous.forEach(function (s) { s.destroy(); }); m.destroy(); };
};
