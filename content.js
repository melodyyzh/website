// ─────────────────────────────────────────────────────────────────────────────
//  SITE CONTENT — the only file you need to edit to update the website.
//  Add a paper: copy one block in `publications` and change the fields.
//  Keep the commas between blocks. Anything with `url: ""` simply hides its link.
//
//  Every number on the site has a `src` (shown under it). Numbers from unpublished work
//  are marked `inPrep: true` and stay hidden until you set `flags.inPrepNumbers` to true.
//
//  Lines to update when things change:
//    • Defended?        → hero.eyebrow, person.role, person.graduation, education[0].dates
//    • Next role?       → flags.nextRole (e.g. "Starting at Example Labs in 2027"), shown in the hero
//    • Paper published? → its `status`, `venue`, `url` in publications, and flip inPrep numbers
// ─────────────────────────────────────────────────────────────────────────────

export default {
  flags: {
    inPrepNumbers: false, // true = also show numbers from manuscripts in preparation
    nextRole: "", // e.g. "Starting at Example Labs in 2027" — leave "" to show nothing
  },

  site: {
    title: "Melody Yiyuan Zhang",
    description:
      "Melody Yiyuan Zhang: Ph.D. in Chemical Engineering and Scientific Computing from the University of Michigan, building fast machine-learned interaction models for nanoparticle self-assembly and inverse design.",
  },

  // Top navigation. `id` must match a section id below; order is the order shown.
  nav: [
    { id: "research", label: "Research" },
    { id: "publications", label: "Publications" },
    { id: "experience", label: "Experience" },
    { id: "writing", label: "Writing" },
    { id: "contact", label: "Contact" },
  ],

  // First screen.
  hero: {
    eyebrow: "Ph.D. · Chemical Engineering & Scientific Computing · University of Michigan",
    nameLines: ["Melody", "Yiyuan Zhang"],
    statement:
      "I build fast, physics-informed machine-learned models of how nanoparticles interact, then give them the inputs designers care about: polymer length, orientation, and shape.",
    scrollCue: "Scroll to coarse-grain",
  },

  // The scroll story: one model that gains a dimension per chapter.
  // Keep these six ids and their order: the 3D scene is choreographed to them.
  chapters: [
    {
      id: "coarse-grain",
      label: "Coarse-graining",
      title: "Accurate coarse-grained polymer-grafted nanoparticles.",
      body:
        "A polymer-grafted nanoparticle is a 4.7 nm core carrying 300 polymer chains. Simulating every bead is faithful, and far too slow for design. I collapse each particle into a single site and fit its interactions with ChIMES, a machine-learned model that is linear in its coefficients and keeps the three-body effects that pairwise models miss.",
      figures: [
        { value: "300 → 1", label: "grafted chains per particle, coarse-grained to one interaction site", src: "JCTC 2025" },
        { value: "R² > 0.99", label: "one-site models against the bead-level reference", src: "JCTC 2025" },
      ],
    },
    {
      id: "design",
      label: "Design dimension",
      title: "Make polymer length an input.",
      body:
        "Inverse design needs a knob a chemist can turn. X-ChIMES adds polymer length α as one more dimension of the model, so a single fit describes the interaction W(r, α) across chain lengths, including lengths it never saw in training. Slide α: shells thicken, the particles spread apart, and the interactions strengthen. Both the two-body attraction and the three-body repulsion grow, so the shells deepen to gold.",
      figures: [
        { value: "0.996", label: "R² at polymer lengths held out of training (two-body)", src: "JCTC 2025" },
        { value: "~10×", label: "less simulation time for training data than umbrella sampling, with co-first author S.-K. A. Lee", src: "JCTC 2025" },
      ],
      control: {
        kind: "alpha",
        label: "Polymer length α (beads per chain)",
        trained: [3, 4, 6, 8],
        heldOut: [5, 7],
        trainedKey: "Trained on",
        heldKey: "Held out",
        // {a} is replaced by the current value.
        trainedText: "α = {a} is one of the four training lengths.",
        heldText: "α = {a} was held out of training, yet the model predicts it (two-body R² 0.996).",
        betweenText: "Between training lengths the model varies smoothly: α is an input, not a lookup table.",
        // Colour bar under the slider; the shells in the scene use the same colours (js/story.js → STRENGTH_RAMP).
        strength: { label: "Shell color · interaction strength", low: "Weaker", high: "Stronger" },
      },
    },
    {
      id: "inverse-design",
      label: "Inverse design",
      title: "Name the crystal. Solve for the chain length.",
      body:
        "With polymer length as a continuous input, digital alchemy runs the question backwards: fix the target FCC or BCC crystal, let Monte Carlo move the particles and α together, and read off the chain length that stabilizes it. Many-body physics decides. Dense lattices favor short chains; more open lattices can favor long ones.",
      figures: [{ value: "1st", label: "use of ChIMES for coarse-grained particles, and its first coupling to inverse design", src: "JCTC 2025" }],
      link: { label: "Read the JCTC 2025 paper", url: "https://doi.org/10.1021/acs.jctc.5c00901" },
    },
    {
      id: "shape",
      label: "Shape & orientation",
      title: "Different angles. Same physics.",
      body:
        "Cubes, ellipsoids, and patchy Janus spheres interact through orientation as well as distance. Aniso-ChIMES multiplies the distance terms by exact orientation functions, keeps only the terms the particle's symmetry allows, and measures distance along its real contact surface. Turn the cube: at 90° it matches itself.",
      note: "Aniso-ChIMES · manuscript in preparation",
      figures: [],
      control: {
        kind: "angle",
        label: "Rotate the particle",
        start: "Original pose. Turn it to 90°.",
        between: "A new orientation, so a different interaction energy.",
        match: "Indistinguishable from the start, so terms that would tell them apart are dropped from the fit.",
      },
    },
    {
      id: "sampling",
      label: "Training data",
      title: "Sample where the energy changes.",
      body:
        "Each training configuration places a partner cube at one position and orientation around a fixed cube, and each needs a reference energy from the detailed model. Choosing those configurations matters as much as choosing the basis functions.",
      note: "Aniso-ChIMES · manuscript in preparation",
      // Highlighted in turn as the points move. Grey and colored refer to the dots in the scene.
      steps: [
        { label: "Even grid", text: "Many points land inside the excluded volume (grey) or far from contact." },
        { label: "Shells that follow the cube", text: "Points crowd in near contact, where the energy changes fastest." },
      ],
    },
    {
      id: "applied",
      label: "Applied R&D",
      title: "Same instincts, semiconductor scale.",
      body:
        "As a 2026 intern on Micron's Advanced Modeling & AI Solutions team, I built a materials search agent and an automated workflow linking material properties, process models, and Silvaco TCAD device structures.",
      link: { label: "See experience", url: "#experience" },
    },
  ],

  // Headings for the sections after the story.
  sections: {
    datasheet: { eyebrow: "Datasheet", title: "By the numbers" },
    research: {
      eyebrow: "Research",
      title: "One model, more dimensions",
      intro:
        "My thesis takes one machine-learned interaction model, ChIMES, and keeps adding inputs: a design attribute (polymer length), then orientation and shape. Each addition keeps the model a linear least-squares fit.",
      software: "Software",
    },
    publications: { eyebrow: "Publications", title: "Papers and talks", talks: "Talks & posters", scholar: "Full list on Google Scholar" },
    experience: { eyebrow: "Experience", title: "Research, industry, and teaching", education: "Education", skills: "Toolkit" },
    writing: {
      eyebrow: "Science writing",
      title: "Explaining materials research to everyone else",
      intro: "I write Materials News for MRS Bulletin, and I reported on AI and materials symposia from the MRS Spring 2026 Meeting for MRS Meeting Scene.",
    },
    recognition: { eyebrow: "Recognition", title: "Awards & news", awards: "Awards", news: "Recent news" },
    contact: { eyebrow: "About", title: "Say hello", intro: "Email is the fastest way to reach me." },
  },

  // Small interface labels.
  labels: {
    skip: "Skip to content",
    menu: "Menu",
    resume: "Résumé",
    cv: "CV",
    contact: "Get in touch",
    copyEmail: "Copy",
    copied: "Copied",
    advisedBy: "Co-advised by",
    inPrep: "In prep.",
    footer: "Built with three.js. Hosted on GitHub Pages.",
    linkNames: { scholar: "Google Scholar", github: "GitHub", linkedin: "LinkedIn", orcid: "ORCID" },
  },

  person: {
    name: "Melody Yiyuan Zhang",
    firstName: "Melody",
    role: "Ph.D., Chemical Engineering & Scientific Computing",
    affiliation: "University of Michigan, Ann Arbor",
    advisors: [
      { name: "Prof. Rebecca K. Lindsey", url: "https://lindseylab.engin.umich.edu/" },
      { name: "Prof. Sharon C. Glotzer", url: "https://glotzerlab.engin.umich.edu/home/" },
    ],
    graduation: "Ph.D. December 2026",
    headshot: "assets/img/headshot.jpg",
    bio: [
      "I completed my Ph.D. in Chemical Engineering and Scientific Computing at the University of Michigan, co-advised by Prof. Rebecca K. Lindsey and Prof. Sharon C. Glotzer.",
      "My thesis builds single-site machine-learned interaction models that are fast enough for the inverse design of nanoparticle self-assembly, then extends them with new inputs: a design attribute (polymer length), then particle orientation and shape.",
      "In 2026 I interned on Micron Technology's Advanced Modeling & AI Solutions team, building AI-enabled materials-search and modeling workflows. I also write Materials News for MRS Bulletin.",
    ],
    hobbies: "Outside of research you can find me boxing, snowboarding, running, gaming, or behind a camera capturing landscapes and automobiles.",
  },

  links: {
    email: "yiyuanmz@umich.edu",
    github: "https://github.com/melodyyzh",
    linkedin: "https://www.linkedin.com/in/melody-zhang-978b4a184/",
    scholar: "https://scholar.google.com/citations?user=cbLeR-UAAAAJ",
    orcid: "https://orcid.org/0000-0001-9788-9958",
    cv: "assets/pdf/Melody_Yiyuan_Zhang_CV.pdf",
    resume: "assets/pdf/Melody_Yiyuan_Zhang_Resume.pdf",
  },

  // Headline numbers (shown large). The first four visible ones are shown; `inPrep: true`
  // items only appear when flags.inPrepNumbers is true. Keep each label short.
  stats: [
    { value: "300 → 1", label: "grafted chains per nanoparticle, coarse-grained to one interaction site", src: "JCTC 2025" },
    { value: "0.996", label: "R² at polymer lengths held out of training", src: "JCTC 2025" },
    { value: "~10×", label: "less simulation time for training data than umbrella sampling, with co-first author S.-K. A. Lee", src: "JCTC 2025" },
    { value: "1st", label: "ChIMES model for coarse-grained particles, and first coupled to inverse design", src: "JCTC 2025" },
  ],

  research: [
    {
      title: "Alchemical many-body models for polymer-grafted nanoparticles (X-ChIMES)",
      status: "Published · JCTC 2025",
      summary:
        "One-site ChIMES models with two- and three-body terms, extended with polymer length as a continuous input, so one model predicts chain lengths held out of training (R² 0.996 two-body, 0.970 three-body). Coupled to digital alchemy in HOOMD-blue, it optimizes polymer length directly for target FCC and BCC crystals. With co-first author S.-K. A. Lee, we generated the training data in about a tenth of the simulation time of umbrella sampling.",
    },
    {
      title: "Aniso-ChIMES: orientation- and shape-aware models for anisotropic particles",
      status: "Manuscript in preparation",
      summary:
        "Combines the ChIMES distance basis with symmetry-reduced orientation functions and shape-aware distance scaling, with analytic forces and torques for rigid-body MD in HOOMD-blue. Tested on triblock Janus spheres, attractive ellipsoids, and rounded cubes, where one-body models reproduce the main structures of their bead-level references.",
    },
    {
      title: "Review: anisotropic machine-learning potentials for nanomaterials",
      status: "Review in preparation",
      summary:
        "Connects hand-built anisotropic potentials such as Gay–Berne and Kern–Frenkel with atomistic ML descriptors, comparing how each represents orientation and symmetry. The argument: low fit error is not enough; a model must reproduce structure and phase behavior in simulation.",
    },
    {
      title: "Sequence and patches as design variables",
      status: "Ongoing",
      summary:
        "Extending the alchemical approach to monomer sequence in grafted polymers, by learning a few continuous coordinates that describe how sequence changes the interaction. In parallel, combining design and orientation inputs for patchy colloids.",
    },
  ],

  // `me` marks author names to highlight. status: "published" | "in-prep"
  me: ["Zhang, M. Y.", "Zhang, Y."],
  publications: [
    {
      title: "Aniso-ChIMES: A Shape- and Symmetry-Adapted Machine-Learned Interaction Model for Anisotropic Nanoparticles",
      authors: "Zhang, M. Y., Lee, S.-K. A., Glotzer, S. C., and Lindsey, R. K.",
      venue: "Manuscript in preparation",
      year: "In prep.",
      status: "in-prep",
      url: "",
      image: "",
    },
    {
      title: "Anisotropic Machine-Learning Potentials for Nanomaterials",
      authors: "Zhang, M. Y., Glotzer, S. C., and Lindsey, R. K.",
      venue: "Review in preparation",
      year: "In prep.",
      status: "in-prep",
      url: "",
      image: "",
    },
    {
      title: "A Generalized Machine-Learning Framework for Developing Alchemical Many-Body Interaction Models for Polymer-Grafted Nanoparticles",
      authors: "Zhang, M. Y.*, Lee, S.-K. A.*, Glotzer, S. C., and Lindsey, R. K.",
      venue: "J. Chem. Theory Comput. 21, 9853–9867",
      year: "2025",
      status: "published",
      note: "*equal contribution",
      url: "https://doi.org/10.1021/acs.jctc.5c00901",
      image: "assets/img/chimes_alchemical.jpg",
      selected: true,
    },
    {
      title: "Amine-Thiol/Selenol Chemistry for Efficient and Stable Perovskite Solar Cells",
      authors: "Finkenauer, B., Zhang, Y., Ma, K., Turnley, J. W., Schulz, J., et al.",
      venue: "J. Phys. Chem. C 127, 930–938",
      year: "2023",
      status: "published",
      url: "https://doi.org/10.1021/acs.jpcc.2c06967",
      image: "assets/img/amine_thiol.jpeg",
    },
    {
      title: "Interface Engineering to Kinetically Trap the Photovoltaic Crystal Phase of Formamidinium Lead Iodide Perovskite",
      authors: "Zhang, Y.",
      venue: "Journal of Purdue Undergraduate Research 11, Article 15",
      year: "2021",
      status: "published",
      url: "https://doi.org/10.7771/2158-4052.1533",
      image: "assets/img/perovskite_schematic.png",
    },
  ],

  talks: [
    { year: "2026", kind: "Oral", event: "Materials Research Society Spring Meeting, Honolulu, HI", title: "A Generalized Alchemical Machine-Learned Interaction Potential for Modeling Anisotropic Nanomaterial Interactions" },
    { year: "2025", kind: "Oral", event: "Midwest Thermodynamics & Statistical Mechanics Conference, Madison, WI", title: "A Generalized Framework for Developing Alchemical Coarse-Grained Interaction Models for Self-Assembling Polymer-Grafted Nanoparticles" },
    { year: "2024", kind: "Oral", event: "AIChE Annual Meeting, San Diego, CA", title: "Generating Nanomaterial Design Surfaces with Physics-Informed Machine Learning Models" },
    { year: "2024", kind: "Poster", event: "Midwest Thermodynamics & Statistical Mechanics Conference, Ann Arbor, MI", title: "Towards Mapping Nanomaterial Design Space with Physics-Informed Machine-Learned Models" },
    { year: "2024", kind: "Poster", event: "American Physical Society March Meeting, Minneapolis, MN", title: "A Machine-Learning Strategy for the Physics-Informed Design of Nanomaterials Using ChIMES" },
  ],

  writing: [
    {
      title: "Turning industrial nanoparticle furnace into a high-entropy alloy factory",
      outlet: "MRS Bulletin · Materials News",
      year: "2026",
      url: "https://link.springer.com/article/10.1557/s43577-026-01205-9",
      image: "assets/img/mrs_bulletin_hea_furnace.jpg",
    },
    {
      title: "Graph theory reveals how disorder enhances optical response in nanoparticle assemblies",
      outlet: "MRS Bulletin · Materials News",
      year: "2026",
      url: "https://link.springer.com/article/10.1557/s43577-026-01171-2",
      image: "assets/img/mrs_bulletin_graph_theory.jpg",
    },
    {
      title: "Shape-shifting nanoparticles introduce dynamic path for CO₂ conversion",
      outlet: "MRS Bulletin · Materials News",
      year: "2026",
      url: "https://link.springer.com/article/10.1557/s43577-026-01170-3",
      image: "assets/img/mrs_bulletin_co2_nanoparticles.png",
    },
    {
      title: "AI-Driven Integration of Molecular Modeling and Experimental Data",
      outlet: "MRS Meeting Scene · Symposium MT04",
      year: "2026",
      url: "https://mrsmeetingscene.substack.com/p/symposium-mt04-from-atoms-to-algorithmsmachine",
    },
    {
      title: "Accelerating Battery Materials Discovery with AI- and Physics-Powered Molecular Universe Platform",
      outlet: "MRS Meeting Scene · Symposium MT02",
      year: "2026",
      url: "https://mrsmeetingscene.substack.com/p/symposium-mt02-automated-materials",
    },
    {
      title: "Solvation Structure Modulation in Aqueous Electrolytes: Stabilizing Pyrazine Radicals and Facilitating Electrochemical Nitrate Reduction",
      outlet: "MRS Meeting Scene · Symposium MT04",
      year: "2026",
      url: "https://mrsmeetingscene.substack.com/p/symposium-mt04-from-atoms-to-algorithmsmachine-1cd",
    },
    {
      title: "Bespoke Machine-Learned Interatomic Potentials: Pushing the Limits of Accuracy and Efficiency",
      outlet: "MRS Meeting Scene · Symposium MT03",
      year: "2026",
      url: "",
    },
    {
      title: "Optimization Method of Monomer Composites' Ratio Leading to the Best Polymer Property Using Machine Learning and Quasi-Quantum Computing",
      outlet: "MRS Meeting Scene · Symposium MT04",
      year: "2026",
      url: "",
    },
  ],

  experience: [
    {
      role: "Advanced Modeling & AI Solutions Intern",
      org: "Micron Technology",
      place: "Boise, ID",
      dates: "May – Aug 2026",
      points: [
        "Built a material search agent that standardizes naming across databases and fuzzy-matches user queries for automation workflows.",
        "Built an end-to-end workflow linking material-property retrieval, data-driven process modeling, and automated Silvaco TCAD structure generation.",
      ],
    },
    {
      role: "Graduate Student Research Assistant",
      org: "Lindsey Group & Glotzer Group, University of Michigan",
      place: "Ann Arbor, MI",
      dates: "Oct 2022 – Present",
      points: [
        "Developed X-ChIMES: many-body ML interaction models with polymer length as a continuous input, coupled to digital alchemy for inverse design of polymer-grafted nanoparticle crystals (JCTC 2025).",
        "Developed Aniso-ChIMES: orientation- and shape-aware ML interaction models with analytic forces and torques for rigid-body MD in HOOMD-blue (manuscript in preparation).",
      ],
    },
    {
      role: "Graduate Student Instructor, Mathematical Analysis for Chemical Engineers",
      org: "University of Michigan",
      place: "Ann Arbor, MI",
      dates: "Aug – Dec 2025",
      points: ["Taught linear algebra, ODEs/PDEs, numerical methods, statistics, and optimization for chemical engineering."],
    },
    {
      role: "Validation Engineering Intern",
      org: "AstraZeneca",
      place: "Mt. Vernon, IN",
      dates: "May – Jul 2021",
      points: ["Compiled annual product quality reports with BIOVIA Discoverant; built a Tulip app for equipment and process risk assessments."],
    },
    {
      role: "Undergraduate Research Assistant",
      org: "Dou Group, Purdue University",
      place: "West Lafayette, IN",
      dates: "Jan 2020 – May 2022",
      points: ["Ligand-assisted perovskites for defect passivation and phase stabilization; 20.1% power conversion efficiency devices."],
    },
  ],

  education: [
    { degree: "Ph.D., Chemical Engineering and Scientific Computing", school: "University of Michigan", dates: "Dec 2026" },
    { degree: "B.S., Chemical Engineering", school: "Purdue University", dates: "May 2022" },
  ],

  awards: [
    { year: "2026", title: "Empowering Research with AI Award", org: "AI Institutes at Michigan (AIIM)", url: "https://aiim.umich.edu/empowering-research-with-ai-award-recipients-2026/" },
    { year: "2025", title: "Best Overall Poster Award", org: "U-M Annual Data Science & AI Summit", url: "" },
    { year: "2025", title: "MICDE Fellowship", org: "Michigan Institute for Computational Discovery & Engineering", url: "https://micde.umich.edu/member/melody-zhang-2/" },
    { year: "2025", title: "2nd Place, Business+Tech Datathon", org: "U-M Ross School of Business", url: "" },
    { year: "2021", title: "1st Place, Undergraduate Research Conference", org: "Purdue College of Engineering", url: "https://www.purdue.edu/undergrad-research/conferences/spring/archive/past-winners.php" },
    { year: "2021", title: "Stephen Craig Outstanding Junior Award", org: "Purdue Chemical Engineering", url: "" },
    { year: "2021", title: "AstraZeneca Rising Star Award", org: "AstraZeneca", url: "" },
    { year: "2021", title: "Women in Engineering Program Scholarship", org: "Purdue University", url: "" },
  ],

  software: [
    { name: "xChIMES", url: "https://github.com/glotzerlab/xchimes", description: "HOOMD-blue + ChIMES code from the JCTC 2025 paper, including alchemical Monte Carlo with X-ChIMES models.", language: "Python" },
    { name: "ChIMES LSQ (Lindsey Lab fork)", url: "https://github.com/LindseyLab-umich/chimes_lsq-LLfork", description: "Fitting code for ChIMES models; the X-ChIMES extension lives in contrib/xchimes.", language: "C++ / Python" },
    { name: "HOOMD-blue", url: "https://github.com/glotzerlab/hoomd-blue", description: "The simulation engine for this work, extended with custom alchemical Monte Carlo and steered-MD modules.", language: "C++ / Python" },
  ],

  skills: [
    { group: "Programming & HPC", items: ["Python", "C++", "Bash", "SQL", "Git", "MPI", "OpenMP"] },
    { group: "Machine learning", items: ["PyTorch", "scikit-learn", "VAE", "GNN", "RAG", "Agentic workflows"] },
    { group: "Simulation & visualization", items: ["HOOMD-blue", "LAMMPS", "Silvaco TCAD", "OVITO", "VMD", "Blender"] },
  ],

  // Newest first. `url` can point to an article; leave "" for none.
  news: [
    { date: "2026-09-28", title: "MRS Bulletin: nanoparticle furnaces as high-entropy alloy factories", url: "https://link.springer.com/article/10.1557/s43577-026-01205-9" },
    { date: "2026-08-31", title: "MRS Bulletin: graph theory and optical response in nanoparticle assemblies", url: "https://link.springer.com/article/10.1557/s43577-026-01171-2" },
    { date: "2026-08-26", title: "MRS Bulletin: shape-shifting nanoparticles for CO₂ conversion", url: "https://link.springer.com/article/10.1557/s43577-026-01170-3" },
    { date: "2026-05-18", title: "Started as an intern on Micron's Advanced Modeling & AI Solutions team", url: "" },
    { date: "2026-05-01", title: "Covered AI and materials symposia as an MRS Meeting Scene reporter", url: "https://mrsmeetingscene.substack.com/" },
  ],
};
