// Fit Met Zorge - website (huisstijl fjord, december 2026)
// De formulieren gaan via de eigen app-server van Fit Met Zorge (appfmz.nl/api/website-contact),
// die ze via Brevo (EU) naar info@fitmetzorge.com mailt. Geen externe formulierdienst meer; er wordt niets opgeslagen.
const menuKnop = document.querySelector(".menuknop");
const nav = document.getElementById("hoofdmenu");
const planCards = document.querySelectorAll("[data-plan]");
const mailForms = document.querySelectorAll("[data-mail-form]");
const signupModal = document.querySelector("[data-signup-modal]");
const signupPlan = document.querySelector("[data-signup-plan]");
const signupTitle = document.querySelector("[data-signup-title]");
const durationOptions = document.querySelector("[data-duration-options]");
const signupCloseButtons = document.querySelectorAll("[data-signup-close]");
let signupScrollY = 0;
let signupTrigger = null;

// Menu op telefoon en tablet
function zetMenu(open) {
  if (!menuKnop || !nav) return;
  nav.classList.toggle("open", open);
  menuKnop.setAttribute("aria-expanded", String(open));
  menuKnop.querySelector(".tekst").textContent = open ? "Sluiten" : "Menu";
}
menuKnop?.addEventListener("click", () => zetMenu(!nav.classList.contains("open")));
nav?.addEventListener("click", (event) => { if (event.target.closest("a")) zetMenu(false); });

function syncSignupViewport() {
  if (!signupModal || signupModal.hidden) return;
  const viewport = window.visualViewport;
  signupModal.style.setProperty("--signup-height", `${viewport?.height ?? window.innerHeight}px`);
  signupModal.style.setProperty("--signup-top", `${viewport?.offsetTop ?? 0}px`);
}
window.visualViewport?.addEventListener("resize", syncSignupViewport);
window.visualViewport?.addEventListener("scroll", syncSignupViewport);
window.addEventListener("resize", syncSignupViewport);

const planDetails = {
  "single-basis": {
    title: "Basis - 1 persoon",
    text: "Voor wie wil starten met persoonlijke begeleiding, techniek en structuur. Je traint 1 keer per week, 4 trainingen per 4 weken, voor €50 per training.",
    points: ["4 trainingen per 4 weken.", "60 minuten per training.", "Persoonlijke begeleiding.", "€200 per 4 weken, opzegbaar met een opzegtermijn van vier weken."],
    durations: ["€50 per training - €200 per 4 weken"]
  },
  "single-progressie": {
    title: "Progressie - 1 persoon",
    text: "Voor wie sneller vooruit wil en meer begeleiding nodig heeft. Je traint 2 keer per week, 8 trainingen per 4 weken, voor €47,50 per training.",
    points: ["8 trainingen per 4 weken.", "60 minuten per training.", "Meer begeleiding en regelmatige progressie.", "€380 per 4 weken, opzegbaar met een opzegtermijn van vier weken."],
    durations: ["€47,50 per training - €380 per 4 weken"]
  },
  "single-transformatie": {
    title: "Transformatie - 1 persoon",
    text: "Het meest intensieve traject voor wie echt wil veranderen. Je traint 3 keer per week, 12 trainingen per 4 weken, voor €40 per training.",
    points: ["12 trainingen per 4 weken.", "60 minuten per training.", "Intensieve begeleiding en maximale structuur.", "€480 per 4 weken, opzegbaar met een opzegtermijn van vier weken."],
    durations: ["€40 per training - €480 per 4 weken"]
  },
  "duo-basis": {
    title: "Duo Basis",
    text: "Samen starten met personal training. Je traint 1 keer per week met 2 personen voor €32,50 p.p. per training.",
    points: ["4 trainingen per 4 weken.", "€260 per 4 weken totaal voor 2 personen.", "Geschikt voor duo's die samen willen starten."],
    durations: ["€32,50 p.p. per training - €260 per 4 weken totaal voor 2 personen"]
  },
  "duo-progressie": {
    title: "Duo Progressie",
    text: "Voor duo's die vaker willen trainen en samen een duidelijk ritme willen opbouwen. Je traint 2 keer per week voor €31,25 p.p. per training.",
    points: ["8 trainingen per 4 weken.", "€500 per 4 weken totaal voor 2 personen.", "Meer begeleiding, meer ritme en meer progressie."],
    durations: ["€31,25 p.p. per training - €500 per 4 weken totaal voor 2 personen"]
  },
  "duo-transformatie": {
    title: "Duo Transformatie",
    text: "Het meest intensieve duo-traject. Je traint samen 3 keer per week voor €27,50 p.p. per training.",
    points: ["12 trainingen per 4 weken.", "€660 per 4 weken totaal voor 2 personen.", "Voor duo's die serieus samen resultaat willen behalen."],
    durations: ["€27,50 p.p. per training - €660 per 4 weken totaal voor 2 personen"]
  },
  "online-coaching": {
    title: "Online coaching",
    text: "Voor wie zelfstandig traint, maar professionele structuur en bijsturing wil. Je krijgt begeleiding via de digitale omgeving, zodat training, voeding en voortgang overzichtelijk blijven.",
    points: ["€200 per 4 weken.", "Persoonlijk trainingsschema per week.", "Voedingsschema en voedingslog per dag.", "Stappen, water, slaap, welzijn en gewicht bijhouden.", "Voortgang, check-ins en persoonlijke bijsturing.", "Geschikt als je op afstand begeleiding wilt met duidelijke accountability."],
    durations: ["Online coaching - €200 per 4 weken"]
  }
};

Object.values(planDetails).forEach((detail) => {
  detail.points.push("Alle prijzen inclusief btw. Betaling en facturatie iedere vier weken (28 dagen), 13 betaalperiodes per jaar.",
    "Opzegbaar met een opzegtermijn van vier weken. Trainingen binnen het pakket horen bij de betreffende vierwekenperiode.",
    "Minimaal 24 uur vooraf afzeggen is kosteloos; daarna wordt de training in rekening gebracht.",
    "Voor nieuwe overeenkomsten; bestaande afspraken blijven ongewijzigd.");
});

function renderDurations(detail) {
  if (!durationOptions) return;
  const options = detail.durations || [];
  durationOptions.innerHTML = options.map((duration, index) => `
    <label class="duration-option">
      <input type="radio" name="Duur / optie" value="${escapeHtml(duration)}" ${options.length === 1 ? "checked" : ""} required>
      <span>${escapeHtml(duration)}</span>
    </label>
  `).join("");

  if (options.length > 1) {
    const firstInput = durationOptions.querySelector("input");
    firstInput?.focus({ preventScroll: true });
  }
}

function openSignup(detail) {
  if (!signupModal) return;
  if (signupModal.hidden) {
    signupScrollY = window.scrollY;
    signupTrigger = document.activeElement;
    document.body.style.top = `-${signupScrollY}px`;
  }
  if (signupPlan) signupPlan.value = detail.title;
  if (signupTitle) {
    signupTitle.textContent = `Je hebt gekozen voor: ${detail.title}. Je pakket loopt per 4 weken (28 dagen). Controleer je keuze en vul je gegevens in.`;
  }
  renderDurations(detail);
  signupModal.hidden = false;
  document.body.classList.add("signup-open");
  syncSignupViewport();
  signupModal.querySelector(".signup-dialog").scrollTop = 0;
  signupModal.querySelector("[data-signup-close]")?.focus({ preventScroll: true });
}

function closeSignup() {
  if (!signupModal || signupModal.hidden) return;
  signupModal.hidden = true;
  document.body.classList.remove("signup-open");
  document.body.style.top = "";
  window.scrollTo({ top: signupScrollY, behavior: "instant" });
  signupTrigger?.focus({ preventScroll: true });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Tab" && signupModal && !signupModal.hidden) {
    const controls = [...signupModal.querySelectorAll("button, input, textarea, a[href]")]
      .filter((element) => !element.disabled && element.getClientRects().length && element.tabIndex >= 0);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }
  if (event.key === "Escape") {
    if (nav?.classList.contains("open")) { zetMenu(false); menuKnop.focus(); }
    closeSignup();
  }
});

// Pakketkeuze (calculatorknop of online coaching) opent het aanmeldvenster
planCards.forEach((card) => {
  card.addEventListener("click", () => {
    const detail = planDetails[card.dataset.plan];
    if (!detail) return;
    openSignup(detail);
  });
});
signupCloseButtons.forEach((button) => button.addEventListener("click", closeSignup));
signupModal?.addEventListener("click", (event) => { if (event.target === signupModal) closeSignup(); });

// Prijscalculator (tarieven)
const calc = document.querySelector(".calculator");
if (calc) {
  const prijzen = JSON.parse(calc.dataset.prijzen);
  const eur = (x) => "€" + x.toLocaleString("nl-NL", { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 });
  const uit = (n) => calc.querySelector(`[data-uit="${n}"]`);
  const reken = () => {
    const f = calc.querySelector('input[name="freq"]:checked').value;
    const p = calc.querySelector('input[name="pers"]:checked').value;
    const [naam, totaal, per, plan] = prijzen[`${p}-${f}`];
    uit("naam").textContent = naam;
    uit("badge").textContent = f === "2" ? "Meest gekozen" : "";
    uit("totaal").textContent = eur(totaal);
    uit("totaal-uitleg").textContent = p === "2" ? "per 4 weken, voor 2 personen" : "per 4 weken";
    uit("per").textContent = eur(per);
    uit("pp").textContent = p === "2" ? " per persoon" : "";
    uit("aantal").textContent = String(Number(f) * 4);
    uit("knop").textContent = `Kies ${naam}`;
    if (plan) uit("knop").dataset.plan = plan;
  };
  calc.addEventListener("change", reken);
  reken();
}

// Stappen klimmen één voor één in beeld
const klims = document.querySelectorAll(".klim");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((items) => items.forEach((it) => {
    if (it.isIntersecting) { it.target.classList.add("zichtbaar"); io.unobserve(it.target); }
  }), { threshold: 0.25 });
  klims.forEach((k) => io.observe(k));
} else {
  klims.forEach((k) => k.classList.add("zichtbaar"));
}

// Actiebalk op telefoon: verbergen als de onderste knoppen, de footer of een formulier in beeld zijn
const balk = document.querySelector(".actiebalk");
const doelen = document.querySelectorAll(".slot, footer, .formulier");
if (balk && doelen.length && "IntersectionObserver" in window) {
  const zichtbaar = new Set();
  const io2 = new IntersectionObserver((items) => {
    items.forEach((it) => (it.isIntersecting ? zichtbaar.add(it.target) : zichtbaar.delete(it.target)));
    balk.classList.toggle("weg", zichtbaar.size > 0);
  });
  doelen.forEach((d) => io2.observe(d));
}

// Formuliervelden -> de velden die de app-server (appfmz.nl) verwacht. Andere velden gaan niet mee.
const MAIL_FIELDS = {
  "Naam": "naam", "email": "email", "Telefoonnummer": "telefoon", "Doel": "doel",
  "Eventuele opmerkingen": "opmerkingen", "Voorkeur dag/tijd": "voorkeur",
  "Pakket": "pakket", "Duur / optie": "duur", "_honey": "website"
};
const MAIL_DIRECT = "Mail je aanvraag naar info@fitmetzorge.com of stuur een WhatsApp naar 06 30 42 21 17.";
const MAIL_ERRORS = {
  mail_off: `Het formulier kan je aanvraag nu niet versturen. Je gegevens blijven hier staan. ${MAIL_DIRECT}`,
  mail_failed: `Het versturen is niet gelukt. Je gegevens blijven hier staan. Probeer het later opnieuw. ${MAIL_DIRECT}`,
  rate_limited: `Er zijn net al een paar aanvragen verstuurd. Je gegevens blijven hier staan. Probeer het later opnieuw. ${MAIL_DIRECT}`,
  invalid: `Controleer je gegevens: een veld is te lang of niet goed ingevuld, of er is nog geen pakket gekozen. Je gegevens blijven hier staan. ${MAIL_DIRECT}`,
  other: `Je aanvraag is niet bevestigd. Je gegevens blijven hier staan. Probeer later opnieuw. ${MAIL_DIRECT}`
};

mailForms.forEach((form) => {
  let pending = false;
  const status = form.querySelector("[data-form-status]");
  const nextUrl = new URL("bedankt.html", window.location.href);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (pending || !form.reportValidity()) return;
    const data = new FormData(form);
    if (data.get("_honey")) {
      status.textContent = "Je aanvraag kon niet worden verwerkt. Neem contact op via info@fitmetzorge.com.";
      return;
    }
    const payload = { type: form.dataset.formType };
    for (const [name, value] of data) {
      if (MAIL_FIELDS[name] && typeof value === "string") payload[MAIL_FIELDS[name]] = value;
    }
    pending = true;
    const button = form.querySelector("[type='submit']");
    button.disabled = true;
    form.setAttribute("aria-busy", "true");
    status.textContent = "Je aanvraag wordt verzonden…";
    const traag = setTimeout(() => {
      status.textContent = "Je aanvraag wordt nog verzonden. Sluit deze pagina niet.";
    }, 6000);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    let accepted = false;
    try {
      // Eigen app-server van Fit Met Zorge (geen externe formulierdienst); die mailt via Brevo naar info@fitmetzorge.com.
      const response = await fetch(form.dataset.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload),
        credentials: "omit",
        signal: controller.signal
      });
      let result = null;
      try { result = await response.json(); } catch {}
      if (!response.ok || !result || result.ok !== true) {
        const error = new Error("provider");
        error.code = result && typeof result.code === "string" ? result.code : "other";
        throw error;
      }
      accepted = true;
      status.textContent = "Fit Met Zorge heeft je aanvraag ontvangen en zal snel contact met je opnemen.";
      // Only a non-sensitive, short-lived acceptance marker is stored.
      try { sessionStorage.setItem("fitmetzorge-form-accepted", String(Date.now())); } catch {}
      window.location.assign(nextUrl.href);
    } catch (error) {
      status.textContent = error.message === "provider"
        ? (MAIL_ERRORS[error.code] || MAIL_ERRORS.other)
        : `We konden niet vaststellen of je aanvraag is ontvangen. Je gegevens blijven hier staan. Controleer je verbinding. Neem bij twijfel contact op via info@fitmetzorge.com voordat je opnieuw verzendt.`;
    } finally {
      clearTimeout(timeout);
      clearTimeout(traag);
      form.removeAttribute("aria-busy");
      if (!accepted) {
        pending = false;
        button.disabled = false;
      }
    }
  });
});

const receipt = document.querySelector("[data-form-receipt]");
if (receipt) {
  try {
    const acceptedAt = Number(sessionStorage.getItem("fitmetzorge-form-accepted"));
    sessionStorage.removeItem("fitmetzorge-form-accepted");
    if (acceptedAt > 0 && Date.now() - acceptedAt < 300000) {
      receipt.textContent = "Fit Met Zorge heeft je aanvraag ontvangen en zal snel contact met je opnemen.";
    }
  } catch {}
}
