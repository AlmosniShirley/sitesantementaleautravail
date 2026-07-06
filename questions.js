// Définition du questionnaire : sections, questions, échelles.
// dimension = catégorie utilisée pour le scoring et les tendances
// reverse = true si un score élevé sur cette question est NEGATIF pour le bien-être

const AGREE_SCALE = [
  { value: 1, label: "Pas du tout" },
  { value: 2, label: "Un peu" },
  { value: 3, label: "Moyennement" },
  { value: 4, label: "Plutôt oui" },
  { value: 5, label: "Tout à fait" },
];

const FREQ_SCALE = [
  { value: 1, label: "Jamais" },
  { value: 2, label: "Rarement" },
  { value: 3, label: "Parfois" },
  { value: 4, label: "Souvent" },
  { value: 5, label: "Toujours" },
];

const SECTIONS = [
  {
    id: "profil",
    title: "Votre profil",
    questions: [
      { id: "metier", label: "Quel est votre métier ?", type: "text", required: true },
      {
        id: "secteur", label: "Quel est le secteur d'activité ?", type: "select", required: true,
        options: ["Industrie", "Commerce / Distribution", "Santé / Social", "Éducation", "Tech / Numérique",
          "Finance / Assurance", "BTP / Construction", "Transport / Logistique", "Administration publique",
          "Hôtellerie / Restauration", "Culture / Média", "Autre"],
      },
      { id: "localisation", label: "Votre localisation (ville, région) ?", type: "text", required: false },
      {
        id: "age", label: "Quel âge avez-vous ?", type: "select", required: true,
        options: ["Moins de 25 ans", "25-34 ans", "35-44 ans", "45-54 ans", "55 ans et plus"],
      },
      {
        id: "genre", label: "Êtes-vous…", type: "radio", required: true,
        options: ["Un homme", "Une femme", "Autre", "Je ne souhaite pas répondre"],
      },
    ],
  },
  {
    id: "securite",
    title: "Sécurité psychologique & conditions de travail",
    questions: [
      {
        id: "secu_psy", label: "Vous sentez-vous en sécurité psychologique pour parler de vos problèmes de santé ou autres difficultés au travail ?",
        type: "scale", scale: AGREE_SCALE, dimension: "psychSecurity",
      },
      {
        id: "amenagement", label: "Est-ce que l'entreprise a aménagé votre poste de travail ?",
        type: "radio", options: ["Oui, complètement", "Partiellement", "Non", "Je n'en ai pas fait la demande"],
        dimension: "accommodation",
      },
      { id: "manque_conditions", label: "Qu'est-ce qui vous manque dans vos conditions de travail ?", type: "textarea" },
      { id: "conditions_ideales", label: "Quelles seraient vos conditions de travail idéales ?", type: "textarea" },
    ],
  },
  {
    id: "detresse",
    title: "Santé psychologique",
    questions: [
      {
        id: "detresse", label: "Êtes-vous en détresse psychologique ?",
        type: "radio", options: ["Oui", "Un peu", "Non", "Je ne sais pas"], dimension: "distress",
      },
      { id: "manifestation", label: "Comment cela se manifeste-t-il ?", type: "textarea", conditionalOn: { id: "detresse", notEquals: "Non" } },
      { id: "soin", label: "Qu'avez-vous fait pour vous soigner / vous soutenir ?", type: "textarea", conditionalOn: { id: "detresse", notEquals: "Non" } },
      {
        id: "soutien_collegues", label: "Avez-vous le soutien de vos collègues ?",
        type: "scale", scale: AGREE_SCALE, dimension: "peerSupport",
      },
      {
        id: "rh_personne", label: "Y a-t-il une personne RH dans votre entreprise pour évoquer vos problèmes ?",
        type: "radio", options: ["Oui", "Non", "Je ne sais pas"], dimension: "hrAccess",
      },
    ],
  },
  {
    id: "charge",
    title: "Charge de travail & équilibre",
    questions: [
      {
        id: "heures_sup", label: "À quelle fréquence devez-vous travailler au-delà de vos horaires habituels pour finaliser vos tâches ?",
        type: "scale", scale: FREQ_SCALE, dimension: "overtime", reverse: true,
      },
      {
        id: "deconnexion", label: "Arrivez-vous à vous déconnecter facilement de votre travail le soir et le week-end ?",
        type: "scale", scale: AGREE_SCALE, dimension: "disconnect",
      },
      {
        id: "delais_realistes", label: "Estimez-vous que les délais qui vous sont imposés sont réalistes ?",
        type: "scale", scale: AGREE_SCALE, dimension: "deadlines",
      },
      {
        id: "autonomie", label: "Disposez-vous d'une autonomie suffisante dans l'organisation de vos tâches quotidiennes ?",
        type: "scale", scale: AGREE_SCALE, dimension: "autonomy",
      },
      {
        id: "objectifs_clairs", label: "Vos objectifs professionnels et les attentes de votre hiérarchie sont-ils clairement définis ?",
        type: "scale", scale: AGREE_SCALE, dimension: "clarity",
      },
      {
        id: "conflit_valeurs", label: "Vous arrive-t-il de devoir accomplir des tâches qui entrent en contradiction avec vos valeurs professionnelles ou personnelles ?",
        type: "scale", scale: FREQ_SCALE, dimension: "valuesConflict", reverse: true,
      },
      {
        id: "soutien_manager", label: "Vous sentez-vous soutenu(e) par votre manager direct en cas de difficulté ou de surcharge ?",
        type: "scale", scale: AGREE_SCALE, dimension: "managerSupport",
      },
      {
        id: "reconnaissance", label: "Estimez-vous que vos efforts et vos résultats sont reconnus à leur juste valeur (financière, managériale ou humaine) ?",
        type: "scale", scale: AGREE_SCALE, dimension: "recognition",
      },
      {
        id: "transparence", label: "Les décisions de la direction qui impactent votre travail vous sont-elles expliquées de manière transparente ?",
        type: "scale", scale: AGREE_SCALE, dimension: "transparency",
      },
    ],
  },
  {
    id: "signaux",
    title: "Signaux de santé",
    questions: [
      {
        id: "fatigue", label: "Au cours des dernières semaines, avez-vous ressenti une fatigue persistante dès le réveil, même après une nuit de sommeil ?",
        type: "scale", scale: FREQ_SCALE, dimension: "fatigue", reverse: true,
      },
      {
        id: "concentration", label: "Éprouvez-vous des difficultés de concentration ou de mémoire qui impactent votre quotidien professionnel ?",
        type: "scale", scale: FREQ_SCALE, dimension: "concentration", reverse: true,
      },
      {
        id: "sens", label: "Diriez-vous que vous trouvez toujours du sens dans vos missions actuelles ?",
        type: "scale", scale: AGREE_SCALE, dimension: "meaning",
      },
    ],
  },
];
