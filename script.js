// ===== State =====
const STORAGE_KEY = "bienetre_reponses_v1";
let currentStep = 0;
let lastResult = null;
let charts = [];

// ===== Supabase (base partagée pour les tendances collectives) =====
const SUPABASE_URL = "https://fymtneawqblsxbrljanq.supabase.co";
const SUPABASE_KEY = "sb_publishable_TCi2wF03JB-XssUNSzIrFQ_fVUXz097";
const supabaseClient =
  typeof window.supabase !== "undefined" ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

function toIntOrNull(v) {
  const n = Number(v);
  return v !== "" && v != null && !Number.isNaN(n) ? n : null;
}

// ===== Navigation between top-level views =====
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.disabled) return;
    showView(btn.dataset.view);
  });
});

function showView(view) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById("view-" + view).classList.add("active");
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  if (view === "trends") renderTrends();
}

// ===== Consent =====
const consentBox = document.getElementById("consentBox");
const startBtn = document.getElementById("startBtn");
consentBox.addEventListener("change", () => (startBtn.disabled = !consentBox.checked));
startBtn.addEventListener("click", () => {
  buildSteps();
  currentStep = 0;
  updateStepVisibility();
  showView("survey");
});

// ===== Build questionnaire steps from SECTIONS (questions.js) =====
function buildSteps() {
  const container = document.getElementById("stepsContainer");
  container.innerHTML = "";
  SECTIONS.forEach((section, idx) => {
    const stepDiv = document.createElement("div");
    stepDiv.className = "step" + (idx === 0 ? " active" : "");
    stepDiv.dataset.index = idx;

    const h2 = document.createElement("h2");
    h2.textContent = section.title;
    stepDiv.appendChild(h2);

    section.questions.forEach((q) => stepDiv.appendChild(renderQuestion(q)));
    container.appendChild(stepDiv);
  });
  bindConditionalQuestions();
}

function renderQuestion(q) {
  const wrap = document.createElement("div");
  wrap.className = "question";
  wrap.dataset.qid = q.id;
  if (q.conditionalOn) wrap.dataset.condOn = q.conditionalOn.id;

  const label = document.createElement("label");
  label.className = "qlabel";
  label.textContent = q.label;
  wrap.appendChild(label);

  if (q.type === "scale") {
    const opts = document.createElement("div");
    opts.className = "scale-options";
    q.scale.forEach((opt) => {
      const optLabel = document.createElement("label");
      optLabel.className = "scale-option";
      optLabel.innerHTML = `<input type="radio" name="${q.id}" value="${opt.value}"><span>${opt.label}</span>`;
      opts.appendChild(optLabel);
    });
    wrap.appendChild(opts);
  } else if (q.type === "radio") {
    const opts = document.createElement("div");
    opts.className = "radio-options";
    q.options.forEach((opt) => {
      const optLabel = document.createElement("label");
      optLabel.className = "radio-option";
      optLabel.innerHTML = `<input type="radio" name="${q.id}" value="${opt}"><span>${opt}</span>`;
      opts.appendChild(optLabel);
    });
    wrap.appendChild(opts);
  } else if (q.type === "select") {
    const select = document.createElement("select");
    select.name = q.id;
    select.innerHTML = `<option value="">Sélectionner…</option>` + q.options.map((o) => `<option value="${o}">${o}</option>`).join("");
    wrap.appendChild(select);
  } else if (q.type === "textarea") {
    const ta = document.createElement("textarea");
    ta.name = q.id;
    ta.placeholder = "Réponse libre (facultatif)";
    wrap.appendChild(ta);
  } else {
    const input = document.createElement("input");
    input.type = "text";
    input.name = q.id;
    wrap.appendChild(input);
  }
  return wrap;
}

// Toggle "checked" style class on scale/radio option click
document.getElementById("surveyForm").addEventListener("click", (e) => {
  const optLabel = e.target.closest(".scale-option, .radio-option");
  if (!optLabel) return;
  const group = optLabel.closest(".scale-options, .radio-options");
  group.querySelectorAll(".scale-option, .radio-option").forEach((el) => el.classList.remove("checked"));
  optLabel.classList.add("checked");
  const input = optLabel.querySelector("input");
  if (input) {
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
});

// Show/hide conditional questions (e.g. only if detresse !== "Non")
function bindConditionalQuestions() {
  document.getElementById("surveyForm").addEventListener("change", (e) => {
    const changedName = e.target.name;
    document.querySelectorAll(`.question[data-cond-on="${changedName}"]`).forEach((qDiv) => {
      const qid = qDiv.dataset.qid;
      const qDef = findQuestion(qid);
      const controlValue = getFieldValue(qDef.conditionalOn.id);
      const shouldShow = qDef.conditionalOn.notEquals ? controlValue !== qDef.conditionalOn.notEquals : true;
      qDiv.style.display = shouldShow ? "" : "none";
    });
  });
  // initial hide
  document.querySelectorAll(".question[data-cond-on]").forEach((qDiv) => {
    qDiv.style.display = "none";
  });
}

function findQuestion(id) {
  for (const section of SECTIONS) {
    const q = section.questions.find((q) => q.id === id);
    if (q) return q;
  }
  return null;
}

function getFieldValue(name) {
  const el = document.querySelector(`[name="${name}"]:checked`) || document.querySelector(`[name="${name}"]`);
  if (!el) return "";
  if (el.type === "radio") {
    const checked = document.querySelector(`[name="${name}"]:checked`);
    return checked ? checked.value : "";
  }
  return el.value || "";
}

// ===== Step navigation =====
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const submitBtn = document.getElementById("submitBtn");

prevBtn.addEventListener("click", () => {
  if (currentStep > 0) {
    currentStep--;
    updateStepVisibility();
  }
});

nextBtn.addEventListener("click", () => {
  if (!validateStep(currentStep)) return;
  if (currentStep < SECTIONS.length - 1) {
    currentStep++;
    updateStepVisibility();
  }
});

function updateStepVisibility() {
  document.querySelectorAll(".step").forEach((s) => s.classList.toggle("active", Number(s.dataset.index) === currentStep));
  prevBtn.style.visibility = currentStep === 0 ? "hidden" : "visible";
  const isLast = currentStep === SECTIONS.length - 1;
  nextBtn.style.display = isLast ? "none" : "inline-block";
  submitBtn.style.display = isLast ? "inline-block" : "none";
  document.getElementById("progressFill").style.width = `${((currentStep + 1) / SECTIONS.length) * 100}%`;
  document.getElementById("progressLabel").textContent = `Étape ${currentStep + 1} / ${SECTIONS.length} — ${SECTIONS[currentStep].title}`;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function validateStep(stepIndex) {
  const section = SECTIONS[stepIndex];
  for (const q of section.questions) {
    const qDiv = document.querySelector(`.question[data-qid="${q.id}"]`);
    if (qDiv.style.display === "none") continue; // hidden conditional question
    const required = q.required !== undefined ? q.required : q.type !== "textarea";
    if (!required) continue;
    const value = getFieldValue(q.id);
    if (!value) {
      qDiv.scrollIntoView({ behavior: "smooth", block: "center" });
      qDiv.style.outline = "2px solid #c65a5a";
      setTimeout(() => (qDiv.style.outline = ""), 1200);
      return false;
    }
  }
  return true;
}

// ===== Submit =====
document.getElementById("surveyForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!validateStep(currentStep)) return;
  const answers = collectAnswers();
  const result = computeResult(answers);
  saveResponse(answers, result);
  lastResult = result;
  renderResults(answers, result);
  document.getElementById("tab-results").disabled = false;
  document.getElementById("tab-trends").disabled = false;
  showView("results");
});

function collectAnswers() {
  const answers = {};
  SECTIONS.forEach((section) => {
    section.questions.forEach((q) => {
      answers[q.id] = getFieldValue(q.id);
    });
  });
  return answers;
}

// ===== Scoring =====
const SCALE_DIMENSIONS = [
  "psychSecurity", "peerSupport", "overtime", "disconnect", "deadlines", "autonomy",
  "clarity", "valuesConflict", "managerSupport", "recognition", "transparency",
  "fatigue", "concentration", "meaning",
];

function computeResult(a) {
  const raw = {
    secu_psy: Number(a.secu_psy) || 0,
    soutien_collegues: Number(a.soutien_collegues) || 0,
    heures_sup: Number(a.heures_sup) || 0,
    deconnexion: Number(a.deconnexion) || 0,
    delais_realistes: Number(a.delais_realistes) || 0,
    autonomie: Number(a.autonomie) || 0,
    objectifs_clairs: Number(a.objectifs_clairs) || 0,
    conflit_valeurs: Number(a.conflit_valeurs) || 0,
    soutien_manager: Number(a.soutien_manager) || 0,
    reconnaissance: Number(a.reconnaissance) || 0,
    transparence: Number(a.transparence) || 0,
    fatigue: Number(a.fatigue) || 0,
    concentration: Number(a.concentration) || 0,
    sens: Number(a.sens) || 0,
  };

  const normalized = [
    raw.secu_psy,
    raw.soutien_collegues,
    6 - raw.heures_sup,
    raw.deconnexion,
    raw.delais_realistes,
    raw.autonomie,
    raw.objectifs_clairs,
    6 - raw.conflit_valeurs,
    raw.soutien_manager,
    raw.reconnaissance,
    raw.transparence,
    6 - raw.fatigue,
    6 - raw.concentration,
    raw.sens,
  ].filter((v) => v > 0);

  const avg = normalized.reduce((s, v) => s + v, 0) / (normalized.length || 1);
  const wellbeingScore = Math.round(avg * 20); // 1..5 -> 20..100

  const flags = {
    highRisk: a.detresse === "Oui" || raw.secu_psy <= 2 || (raw.fatigue >= 4 && raw.concentration >= 4),
    moderateRisk: a.detresse === "Un peu" || raw.secu_psy === 3,
    overload: raw.heures_sup >= 4 || raw.deconnexion <= 2 || raw.delais_realistes <= 2,
    lowSupport: raw.soutien_collegues <= 2 || raw.soutien_manager <= 2 || a.rh_personne === "Non",
    valuesConflict: raw.conflit_valeurs >= 4,
    lowRecognition: raw.reconnaissance <= 2,
    lowTransparency: raw.transparence <= 2,
    lowAutonomy: raw.autonomie <= 2,
    unclearGoals: raw.objectifs_clairs <= 2,
    lowMeaning: raw.sens <= 2,
    noAccommodation: a.amenagement === "Non",
    isManagerOrLeader: /manager|directeur|directrice|dirigean|g[ée]rant|fondateur|fondatrice|ceo|co-fondateur|responsable d|chef d'entreprise|ind[ée]pendant|freelance/i.test(
      a.metier || ""
    ),
  };

  return { wellbeingScore, raw, flags };
}

// ===== Persistence =====
function loadResponses() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveResponse(answers, result) {
  const all = loadResponses();
  all.push({
    id: Date.now() + "_" + Math.random().toString(36).slice(2, 8),
    date: new Date().toISOString(),
    ...answers,
    wellbeingScore: result.wellbeingScore,
  });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));

  if (supabaseClient) {
    supabaseClient
      .from("responses")
      .insert({
        metier: answers.metier,
        secteur: answers.secteur,
        localisation: answers.localisation,
        age: answers.age,
        genre: answers.genre,
        secu_psy: toIntOrNull(answers.secu_psy),
        amenagement: answers.amenagement,
        manque_conditions: answers.manque_conditions,
        conditions_ideales: answers.conditions_ideales,
        detresse: answers.detresse,
        manifestation: answers.manifestation,
        soin: answers.soin,
        soutien_collegues: toIntOrNull(answers.soutien_collegues),
        rh_personne: answers.rh_personne,
        heures_sup: toIntOrNull(answers.heures_sup),
        deconnexion: toIntOrNull(answers.deconnexion),
        delais_realistes: toIntOrNull(answers.delais_realistes),
        autonomie: toIntOrNull(answers.autonomie),
        objectifs_clairs: toIntOrNull(answers.objectifs_clairs),
        conflit_valeurs: toIntOrNull(answers.conflit_valeurs),
        soutien_manager: toIntOrNull(answers.soutien_manager),
        reconnaissance: toIntOrNull(answers.reconnaissance),
        transparence: toIntOrNull(answers.transparence),
        fatigue: toIntOrNull(answers.fatigue),
        concentration: toIntOrNull(answers.concentration),
        sens: toIntOrNull(answers.sens),
        wellbeing_score: result.wellbeingScore,
      })
      .then(({ error }) => {
        if (error) console.error("Erreur d'enregistrement partagé (Supabase) :", error.message);
      });
  }
}

// ===== Results / Plan d'action =====
function renderResults(a, result) {
  const { wellbeingScore, flags } = result;
  const color = wellbeingScore >= 70 ? "#2f7d6b" : wellbeingScore >= 40 ? "#e9a23b" : "#c65a5a";

  const badges = [];
  if (flags.highRisk) badges.push(`<span class="badge risk">Signaux de détresse</span>`);
  if (flags.overload) badges.push(`<span class="badge watch">Surcharge de travail</span>`);
  if (flags.lowSupport) badges.push(`<span class="badge watch">Soutien insuffisant</span>`);
  if (flags.valuesConflict) badges.push(`<span class="badge watch">Conflit de valeurs</span>`);
  if (!flags.highRisk && !flags.overload && !flags.lowSupport) badges.push(`<span class="badge ok">Aucun signal critique détecté</span>`);

  document.getElementById("resultsSummary").innerHTML = `
    <div class="score-hero">
      <div class="score-ring" style="--pct:${wellbeingScore}; --ring-color:${color}">
        <div class="score-ring-inner">${wellbeingScore}<span>/ 100</span></div>
      </div>
      <div>
        <h2 style="margin:0 0 8px">Votre score de bien-être au travail</h2>
        <p class="muted" style="margin:0 0 8px">Score indicatif sur 100, calculé à partir de vos réponses (sécurité psychologique, charge, soutien, sens au travail).</p>
        <div>${badges.join("")}</div>
      </div>
    </div>`;

  document.getElementById("resultsPlan").innerHTML = buildPlanHTML(a, result);
}

function buildPlanHTML(a, { flags }) {
  const blocks = [];

  if (flags.highRisk) {
    blocks.push(`
      <div class="plan-block urgent">
        <h3>⚠️ Signaux de détresse identifiés — agir rapidement</h3>
        <ul>
          <li>Contactez le <strong>médecin du travail</strong> : vous pouvez demander une visite à tout moment, même sans passer par votre employeur (Art. L4624-1 du Code du travail). Ces échanges sont couverts par le <strong>secret médical</strong>.</li>
          <li><strong>3114</strong> — numéro national de prévention du suicide, gratuit, confidentiel, 24h/24 et 7j/7.</li>
          <li>Si besoin, votre médecin traitant peut prescrire un <strong>arrêt de travail</strong> : la suspension du contrat vous protège contre le licenciement (hors faute grave ou impossibilité de maintien de l'emploi).</li>
          <li>Le dispositif <strong>« Mon soutien psy »</strong> permet un accompagnement psychologique remboursé par l'Assurance Maladie, sur orientation de votre médecin traitant.</li>
          <li>Parlez-en à un représentant du personnel (CSE) ou au référent harcèlement du CSE si la souffrance est liée à une situation de travail.</li>
        </ul>
      </div>`);
  }

  if (flags.overload) {
    blocks.push(`
      <div class="plan-block">
        <h3>⏱ Charge de travail & droit à la déconnexion</h3>
        <ul>
          <li>Le <strong>droit à la déconnexion</strong> (Art. L2242-17 du Code du travail) doit faire l'objet d'un accord ou d'une charte dans l'entreprise : demandez à en prendre connaissance.</li>
          <li>Demandez un entretien avec votre manager ou les RH pour revoir vos priorités et votre charge de travail.</li>
          <li>Si vous êtes au forfait jours, un <strong>entretien annuel sur la charge de travail</strong> est obligatoire (Art. L3121-64).</li>
          <li>Les heures supplémentaires doivent être rémunérées ou compensées par un repos équivalent (Art. L3121-28 et suivants).</li>
        </ul>
      </div>`);
  }

  if (flags.lowSupport) {
    blocks.push(`
      <div class="plan-block">
        <h3>🤝 Soutien et écoute</h3>
        <ul>
          <li>Identifiez le référent RH ou le représentant du personnel (CSE) le plus accessible dans votre structure.</li>
          <li>Le CSE dispose d'un <strong>droit d'alerte</strong> en cas d'atteinte à la santé physique ou mentale d'un salarié (Art. L2312-59 du Code du travail).</li>
          <li>Si l'entreprise dispose d'un service social du travail ou d'une ligne d'écoute (numéro vert psychologique), sollicitez-le.</li>
        </ul>
      </div>`);
  }

  if (flags.noAccommodation) {
    blocks.push(`
      <div class="plan-block">
        <h3>🛠 Aménagement du poste de travail</h3>
        <ul>
          <li>Demandez une <strong>visite médicale à la demande</strong> auprès du médecin du travail — c'est un droit, indépendant de l'accord de l'employeur (Art. L4624-1).</li>
          <li>Si votre état de santé le justifie, la <strong>RQTH</strong> (reconnaissance de la qualité de travailleur handicapé) ouvre droit à un aménagement raisonnable du poste (Art. L5213-6).</li>
          <li>L'employeur a une <strong>obligation de sécurité</strong> envers ses salariés, incluant la prévention des risques psychosociaux (Art. L4121-1).</li>
        </ul>
      </div>`);
  }

  if (flags.valuesConflict) {
    blocks.push(`
      <div class="plan-block">
        <h3>⚖️ Conflit de valeurs / dilemme éthique</h3>
        <ul>
          <li>En cas de danger grave et imminent, vous disposez d'un <strong>droit de retrait</strong> (Art. L4131-1).</li>
          <li>Un salarié qui signale de bonne foi des faits contraires à la loi ou à l'intérêt général peut bénéficier du statut de <strong>lanceur d'alerte</strong> (loi Sapin II modifiée par la loi Waserman de 2022), qui protège contre les représailles.</li>
          <li>Demandez un entretien professionnel pour clarifier vos missions et leurs limites.</li>
        </ul>
      </div>`);
  }

  if (flags.lowRecognition || flags.lowTransparency || flags.unclearGoals || flags.lowAutonomy) {
    blocks.push(`
      <div class="plan-block">
        <h3>🎯 Organisation, clarté et reconnaissance</h3>
        <ul>
          <li>L'<strong>entretien professionnel</strong> (obligatoire tous les 2 ans, Art. L6315-1) est un moment formel pour aborder objectifs, charge et reconnaissance.</li>
          <li>Demandez une clarification écrite de vos objectifs et priorités auprès de votre manager.</li>
          <li>Ces sujets d'organisation du travail peuvent être portés à l'ordre du jour du CSE.</li>
        </ul>
      </div>`);
  }

  if (flags.isManagerOrLeader) {
    blocks.push(`
      <div class="plan-block">
        <h3>🧭 Vous encadrez ou dirigez une activité ?</h3>
        <ul>
          <li><strong>APESA</strong> (Aide Psychologique aux Entrepreneurs en Souffrance Aiguë) : structure dédiée aux chefs d'entreprise, indépendants et mandataires sociaux en situation de crise ou de détresse financière/psychologique. Le repérage se fait souvent via l'expert-comptable, le tribunal de commerce ou la chambre consulaire — n'hésitez pas à demander à être orienté(e).</li>
          <li><strong>Numéro vert de votre CCI</strong> (Chambre de Commerce et d'Industrie) : souvent activé en partenariat avec des cellules psychologiques locales pour soutenir les dirigeants et indépendants — renseignez-vous auprès de votre CCI régionale.</li>
        </ul>
      </div>`);
  }

  blocks.push(`
    <div class="plan-block">
      <h3>📞 Lignes d'écoute et de soutien psychologique (anonymes et gratuites)</h3>
      <ul>
        <li><strong>3114</strong> — numéro national de prévention du suicide. Si la détresse est aiguë, immédiate, ou que des idées noires apparaissent, ce numéro gratuit et confidentiel permet de parler tout de suite à des professionnels de santé formés à la gestion de crise, 24h/24 et 7j/7.</li>
        <li><strong>Souffrance et Travail</strong> (association fondée par la psychologue Marie Pezé) : la référence en France sur la souffrance au travail. Propose un site de ressources très complet et un réseau national de consultations spécialisées (psychologues, psychiatres, avocats) — <strong>souffrance-et-travail.com</strong>.</li>
        <li><strong>HTST</strong> (Halte au Harcèlement de Réseau et au Terrorisme Psychologique) : spécialisée dans le soutien aux victimes de harcèlement moral ou managérial au travail — écoute, conseils juridiques, partage d'expériences.</li>
      </ul>
    </div>

    <div class="plan-block">
      <h3>🏥 Le réseau médical et institutionnel</h3>
      <ul>
        <li><strong>Médecine du travail</strong> (Service de Prévention et de Santé au Travail) : le médecin du travail est soumis au secret médical. Vous pouvez demander une <strong>visite à la demande du salarié</strong>, sans que l'employeur en connaisse le motif. Il peut préconiser un aménagement de poste ou une inaptitude temporaire (Art. L4624-1).</li>
        <li><strong>CSE</strong> et représentants du personnel : ils disposent d'un <strong>droit d'alerte</strong> en cas de danger grave et imminent pour la santé physique ou mentale des salariés, notamment en cas de risques psychosociaux ou de harcèlement (Art. L2312-59 et L4131-2).</li>
      </ul>
    </div>

    <div class="plan-block">
      <h3>📖 Vos droits en tant que salarié(e)</h3>
      <ul>
        <li><strong>Obligation de sécurité de l'employeur</strong> : il doit prévenir les risques professionnels, y compris psychosociaux (Art. L4121-1 du Code du travail).</li>
        <li><strong>Interdiction du harcèlement moral</strong> (Art. L1152-1) et <strong>sexuel</strong> (Art. L1153-1), et de toute <strong>discrimination</strong> (Art. L1132-1, notamment liée à l'état de santé ou au handicap).</li>
        <li><strong>Droit d'alerte</strong> des représentants du personnel en cas d'atteinte à la santé (Art. L2312-59).</li>
        <li><strong>Droit à la déconnexion</strong> (Art. L2242-17).</li>
        <li><strong>Confidentialité</strong> des échanges avec le médecin du travail (secret médical), qui ne peut communiquer votre état de santé à l'employeur.</li>
        <li>En cas d'arrêt de travail, protection contre le licenciement pendant la suspension du contrat (sauf faute grave ou impossibilité de maintien de l'emploi), et possibilité de <strong>visite de pré-reprise</strong>.</li>
      </ul>
    </div>

    <div class="plan-block">
      <h3>📍 Soins et accompagnement complémentaires</h3>
      <ul>
        <li><strong>Médecin traitant</strong> ou psychologue, via le dispositif <strong>« Mon soutien psy »</strong> (séances remboursées par l'Assurance Maladie, sur orientation du médecin traitant).</li>
      </ul>
    </div>

    <div class="plan-block">
      <h3>⚖️ Aide juridique</h3>
      <ul>
        <li><strong>Défenseur des droits — Allô Discriminations : 3928</strong>, saisine gratuite en cas de discrimination liée à la santé, au handicap ou à un autre critère protégé, ou de harcèlement discriminatoire au travail.</li>
        <li><strong>Maisons de Justice et du Droit (MJD)</strong> : consultations juridiques gratuites et confidentielles avec des avocats, pour comprendre les recours possibles face à un employeur.</li>
        <li><strong>Inspection du travail</strong> dont dépend votre établissement.</li>
        <li>Un <strong>avocat en droit social</strong> ou un <strong>syndicat</strong> pour vous accompagner sur les démarches.</li>
      </ul>
    </div>

    <p class="disclaimer">Ces informations sont fournies à titre indicatif et pédagogique ; elles ne constituent pas un avis juridique ou médical personnalisé.
    Pour votre situation, rapprochez-vous du médecin du travail, de l'inspection du travail, d'un avocat en droit social ou d'un syndicat.</p>
  `);

  return blocks.join("");
}

// ===== Trends =====
async function renderTrends() {
  const content = document.getElementById("trendsContent");
  document.getElementById("responseCount").textContent = "Chargement…";
  content.innerHTML = `<div class="card"><p class="muted">Chargement des réponses partagées…</p></div>`;

  let all = [];
  let source = "local";

  if (supabaseClient) {
    const { data, error } = await supabaseClient.from("responses").select("*");
    if (error) {
      content.innerHTML = `<div class="card"><p class="muted">Impossible de charger les tendances partagées pour le moment (${error.message}). Vérifiez votre connexion internet, ou consultez les réponses locales ci-dessous.</p></div>`;
      all = loadResponses();
    } else {
      all = (data || []).map((r) => ({ ...r, wellbeingScore: r.wellbeing_score, date: r.created_at }));
      source = "shared";
    }
  } else {
    all = loadResponses();
  }

  document.getElementById("responseCount").textContent =
    source === "shared"
      ? `${all.length} réponse(s) au total (toutes personnes confondues)`
      : `${all.length} réponse(s) enregistrée(s) dans ce navigateur`;

  charts.forEach((c) => c.destroy());
  charts = [];

  if (all.length === 0) {
    content.innerHTML = `<div class="card"><p class="muted">Aucune réponse pour le moment. Complétez le questionnaire pour voir apparaître des tendances.</p></div>`;
    return;
  }

  const avgScore = Math.round(all.reduce((s, r) => s + (r.wellbeingScore || 0), 0) / all.length);
  const pctDetresse = pct(all, (r) => r.detresse === "Oui" || r.detresse === "Un peu");
  const pctLowSecu = pct(all, (r) => Number(r.secu_psy) <= 2);
  const pctOvertime = pct(all, (r) => Number(r.heures_sup) >= 4);
  const pctNoRH = pct(all, (r) => r.rh_personne === "Non");

  content.innerHTML = `
    <div class="card trend-grid">
      <div class="stat-card"><div class="stat-num">${avgScore}/100</div><div class="stat-label">Score de bien-être moyen</div></div>
      <div class="stat-card"><div class="stat-num">${pctDetresse}%</div><div class="stat-label">En détresse psychologique (oui/un peu)</div></div>
      <div class="stat-card"><div class="stat-num">${pctLowSecu}%</div><div class="stat-label">Sécurité psychologique faible</div></div>
      <div class="stat-card"><div class="stat-num">${pctOvertime}%</div><div class="stat-label">Dépassement fréquent des horaires</div></div>
      <div class="stat-card"><div class="stat-num">${pctNoRH}%</div><div class="stat-label">Aucun contact RH identifié</div></div>
    </div>

    <div class="card">
      <h3>Score de bien-être moyen par secteur d'activité</h3>
      <canvas id="chartSecteur"></canvas>
    </div>
    <div class="card">
      <h3>Répartition par genre</h3>
      <canvas id="chartGenre"></canvas>
    </div>
    <div class="card">
      <h3>Score de bien-être moyen par tranche d'âge</h3>
      <canvas id="chartAge"></canvas>
    </div>
    <div class="card">
      <h3>Fréquence des dépassements d'horaires</h3>
      <canvas id="chartHeuresSup"></canvas>
    </div>
    <div class="card">
      <h3>Évolution du score de bien-être moyen dans le temps</h3>
      <canvas id="chartEvolution"></canvas>
    </div>
  `;

  charts.push(barByGroup("chartSecteur", all, "secteur"));
  charts.push(pieByGroup("chartGenre", all, "genre"));
  charts.push(barByGroup("chartAge", all, "age"));
  charts.push(freqChart("chartHeuresSup", all, "heures_sup"));
  charts.push(evolutionChart("chartEvolution", all));
}

function pct(all, predicate) {
  return Math.round((all.filter(predicate).length / all.length) * 100);
}

function groupAverage(all, field) {
  const groups = {};
  all.forEach((r) => {
    const key = r[field] || "Non renseigné";
    if (!groups[key]) groups[key] = [];
    groups[key].push(r.wellbeingScore || 0);
  });
  return Object.entries(groups).map(([label, values]) => ({
    label,
    value: Math.round(values.reduce((s, v) => s + v, 0) / values.length),
    count: values.length,
  }));
}

function barByGroup(canvasId, all, field) {
  const data = groupAverage(all, field);
  return new Chart(document.getElementById(canvasId), {
    type: "bar",
    data: {
      labels: data.map((d) => `${d.label} (n=${d.count})`),
      datasets: [{ label: "Score moyen de bien-être", data: data.map((d) => d.value), backgroundColor: "#d2158d" }],
    },
    options: { scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } },
  });
}

function pieByGroup(canvasId, all, field) {
  const counts = {};
  all.forEach((r) => {
    const key = r[field] || "Non renseigné";
    counts[key] = (counts[key] || 0) + 1;
  });
  return new Chart(document.getElementById(canvasId), {
    type: "pie",
    data: {
      labels: Object.keys(counts),
      datasets: [{ data: Object.values(counts), backgroundColor: ["#d2158d", "#a0208d", "#fdecd1", "#6d0e56", "#f2a6d1"] }],
    },
  });
}

function freqChart(canvasId, all, field) {
  const labels = ["1 - Jamais", "2 - Rarement", "3 - Parfois", "4 - Souvent", "5 - Toujours"];
  const counts = [0, 0, 0, 0, 0];
  all.forEach((r) => {
    const v = Number(r[field]);
    if (v >= 1 && v <= 5) counts[v - 1]++;
  });
  return new Chart(document.getElementById(canvasId), {
    type: "bar",
    data: { labels, datasets: [{ label: "Nombre de réponses", data: counts, backgroundColor: "#a0208d" }] },
    options: { scales: { y: { beginAtZero: true } }, plugins: { legend: { display: false } } },
  });
}

function evolutionChart(canvasId, all) {
  const sorted = [...all].sort((a, b) => new Date(a.date) - new Date(b.date));
  return new Chart(document.getElementById(canvasId), {
    type: "line",
    data: {
      labels: sorted.map((r) => new Date(r.date).toLocaleDateString("fr-FR")),
      datasets: [{ label: "Score de bien-être", data: sorted.map((r) => r.wellbeingScore || 0), borderColor: "#d2158d", tension: 0.25, fill: false }],
    },
    options: { scales: { y: { beginAtZero: true, max: 100 } } },
  });
}

// ===== CSV export / import =====
document.getElementById("exportBtn").addEventListener("click", () => {
  const all = loadResponses();
  if (all.length === 0) return;
  const keys = Array.from(new Set(all.flatMap((r) => Object.keys(r))));
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [keys.join(","), ...all.map((r) => keys.map((k) => escape(r[k])).join(","))];
  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `reponses_bien_etre_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("importInput").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const imported = parseCSV(reader.result);
    const existing = loadResponses();
    const existingIds = new Set(existing.map((r) => r.id));
    const merged = existing.concat(imported.filter((r) => r.id && !existingIds.has(r.id)));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    renderTrends();
    e.target.value = "";
  };
  reader.readAsText(file);
});

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const headers = splitCSVLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = splitCSVLine(line);
    const obj = {};
    headers.forEach((h, i) => (obj[h] = values[i] ?? ""));
    if (obj.wellbeingScore) obj.wellbeingScore = Number(obj.wellbeingScore);
    return obj;
  });
}

function splitCSVLine(line) {
  const result = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        cur += c;
      }
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ",") {
        result.push(cur);
        cur = "";
      } else cur += c;
    }
  }
  result.push(cur);
  return result;
}

document.getElementById("clearBtn").addEventListener("click", () => {
  const message = supabaseClient
    ? "Effacer votre copie locale (utilisée pour l'export CSV) ? Cela n'efface pas la base partagée utilisée pour les tendances de toute l'entreprise."
    : "Effacer définitivement toutes les réponses enregistrées dans ce navigateur ?";
  if (confirm(message)) {
    localStorage.removeItem(STORAGE_KEY);
    renderTrends();
    if (!supabaseClient) {
      document.getElementById("tab-results").disabled = true;
      document.getElementById("tab-trends").disabled = false;
    }
  }
});

// ===== Init =====
(function init() {
  if (supabaseClient) {
    // Les tendances viennent d'une base partagée : consultables même sans avoir répondu soi-même.
    document.getElementById("tab-trends").disabled = false;
  } else {
    const existing = loadResponses();
    if (existing.length > 0) document.getElementById("tab-trends").disabled = false;
  }
})();
