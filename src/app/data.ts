export interface ServiceItem {
  id: string;
  title: string;
  subtitle: string;
  copy: string;
  moqLabel: string;
  leadTimeLabel: string;
  artisanRole: string;
  deliverables: string[];
  image: string;
  alt: string;
}

export const services: ServiceItem[] = [
  {
    id: "bulk-production",
    title: "Bulk garment production",
    subtitle: "Cut-and-sew runs from 50 to 5,000+ units",
    copy: "Consistent bulk manufacturing built around your patterns, size ratios, and delivery schedule.",
    moqLabel: "MOQ: 50+ pcs",
    leadTimeLabel: "3 to 6 weeks",
    artisanRole: "Sewing Lines",
    deliverables: [
      "Dedicated line balanced to your garment",
      "Inline seam and stitch-density checks",
      "Live progress tracking by Job Code",
    ],
    image: "/images/sewing-production-line.jpg",
    alt: "Master tailors operating industrial sewing machines on the Surulere factory floor",
  },
  {
    id: "private-label",
    title: "Private-label manufacturing",
    subtitle: "Woven labels, trims, and retail packaging",
    copy: "Retail-ready garments finished with your custom neck labels, care tags, hardware, and packaging.",
    moqLabel: "MOQ: 100+ pcs",
    leadTimeLabel: "4 to 6 weeks",
    artisanRole: "Trims & Finishing",
    deliverables: [
      "Custom woven neck labels, care tags, and swing tags",
      "Quality zippers, buttons, and custom drawcords",
      "Steam pressing, folding, and size-labeled packing",
    ],
    image: "/images/private-label-finishing.jpg",
    alt: "Custom woven neck labels, buttons, tags, and folded textiles",
  },
  {
    id: "pattern-grading",
    title: "Pattern drafting & grading",
    subtitle: "Master blocks, fit samples, and XS–XXL grading",
    copy: "We turn sketches, tech packs, or reference samples into clean production patterns graded across sizes.",
    moqLabel: "Sample + Bulk",
    leadTimeLabel: "7 to 14 days sample",
    artisanRole: "Pattern Studio",
    deliverables: [
      "Pattern drafting and XS to XXL size grading",
      "First-fit sample with revision round",
      "Efficient marker layout to save fabric yardage",
    ],
    image: "/images/pattern-cutting-studio.jpg",
    alt: "Pattern designer reviewing garment blocks and fabric bolts",
  },
  {
    id: "quality-dispatch",
    title: "Quality control & dispatch",
    subtitle: "Measurement checks, pressing, and delivery",
    copy: "Every batch is checked against your approved measurements, steam pressed, and packed for local or international delivery.",
    moqLabel: "Every batch",
    leadTimeLabel: "48-hour final check",
    artisanRole: "Quality & Finishing",
    deliverables: [
      "Measurement checks across XS to XXL sizes",
      "Seam strength and finishing inspection",
      "Carton packing list for Lagos or air freight dispatch",
    ],
    image: "/images/qc-finishing-bay.jpg",
    alt: "Quality inspector checking a tailored blazer on a dress form",
  },
];

export interface ProcessStageDetail {
  id: string;
  stageCode: string;
  title: string;
  leadRole: string;
  duration: string;
  copy: string;
  checkpoints: string[];
  image: string;
  alt: string;
}

export const processStages: ProcessStageDetail[] = [
  {
    id: "brief",
    stageCode: "Brief & Costing",
    title: "Share your brief and quantities",
    leadRole: "Merchandising Desk",
    duration: "Days 1–2",
    copy: "Send your garment type, target quantity, and size breakdown through the Quote Studio to receive a Job Code and clear cost estimate.",
    checkpoints: [
      "Instant Job Code and job ticket",
      "Fabric yardage estimate",
      "Volume pricing breakdown",
    ],
    image: "/images/hero-lagos-atelier.jpg",
    alt: "Tailors and pattern designers reviewing garment specs and fabric swatches",
  },
  {
    id: "pattern",
    stageCode: "Pattern & Costing",
    title: "Pattern drafting and quote approval",
    leadRole: "Pattern Studio",
    duration: "Days 3–7",
    copy: "We draft or verify your master block, grade across XS to XXL, and confirm final fabric consumption and pricing.",
    checkpoints: [
      "Graded measurement chart (in & cm)",
      "Marker layout for clean fabric yield",
      "Production confirmation and deposit",
    ],
    image: "/images/pattern-cutting-studio.jpg",
    alt: "Pattern designer checking graded garment patterns and fabric rolls",
  },
  {
    id: "cutting",
    stageCode: "Sample & Cutting",
    title: "Sample sign-off and fabric cutting",
    leadRole: "Cutting Floor",
    duration: "Week 2",
    copy: "Once your pre-production sample is approved, fabric rolls are relaxed, laid, and cut into size-labeled bundles.",
    checkpoints: [
      "Fabric relaxation and shrinkage check",
      "Shade-lot sorting and bundle tagging",
      "Cut-panel check before sewing",
    ],
    image: "/images/private-label-finishing.jpg",
    alt: "Woven labels, buttons, tags, and cut textile stacks",
  },
  {
    id: "sewing",
    stageCode: "Sewing & Inspection",
    title: "Bulk sewing and inline checks",
    leadRole: "Sewing & QC Team",
    duration: "Weeks 3–4",
    copy: "Garments move through lockstitch, overlock, coverstitch, and buttonhole stations with continuous measurement checks.",
    checkpoints: [
      "Sewing line matched to your fabric weight",
      "Live sewn and inspected unit counts",
      "Measurement and seam verification",
    ],
    image: "/images/sewing-production-line.jpg",
    alt: "Master tailors sewing garments on the Surulere floor",
  },
  {
    id: "dispatch",
    stageCode: "Finishing & Dispatch",
    title: "Pressing, packing, and delivery",
    leadRole: "Finishing & Dispatch",
    duration: "Weeks 4–5",
    copy: "Finished pieces are trimmed, steam pressed, labeled, packed by size ratio, and shipped within Lagos or abroad.",
    checkpoints: [
      "Vacuum-table steam pressing",
      "Size-sorted carton packing list",
      "Local courier or international freight",
    ],
    image: "/images/qc-finishing-bay.jpg",
    alt: "Quality inspector checking a finished blazer before packing",
  },
];

export const steps: [string, string, string][] = processStages.map((s) => [
  s.id,
  s.title,
  s.copy,
]);

export interface GarmentCategoryCard {
  title: string;
  tag: string;
  gsmRange: string;
  moq: string;
  description: string;
  image: string;
  alt: string;
}

export const garmentCategories: GarmentCategoryCard[] = [
  {
    title: "Streetwear & Jersey",
    tag: "Hoodies, tees, sweatshirts",
    gsmRange: "240–480 GSM fleece & jersey",
    moq: "50 pcs / style",
    description:
      "Boxy tees, heavyweight hoodies, clean coverstitch hems, screen print, and embroidery.",
    image: "/images/sewing-production-line.jpg",
    alt: "Cotton streetwear t-shirts and hoodies on the sewing floor",
  },
  {
    title: "Tailoring & Outerwear",
    tag: "Blazers, trousers, coats",
    gsmRange: "220–380 GSM gabardine, linen & wool",
    moq: "50 pcs / style",
    description:
      "Structured blazers, pleated trousers, welt pockets, clean linings, and tailored pressing.",
    image: "/images/qc-finishing-bay.jpg",
    alt: "Tailored blazer in the finishing bay",
  },
  {
    title: "Resortwear & Womenswear",
    tag: "Dresses, sets, shirts",
    gsmRange: "90–210 GSM silk, viscose, adire & linen",
    moq: "50 pcs / style",
    description:
      "French-seamed shirts, fluid dresses, concealed zips, and clean lightweight finishing.",
    image: "/images/lagos-atelier-lookbook.jpg",
    alt: "Contemporary womenswear and resortwear on a garment rail",
  },
  {
    title: "Uniforms, Workwear & Denim",
    tag: "Uniforms, cargo, heavy twill",
    gsmRange: "260–420 GSM denim, ripstop & twill",
    moq: "100 pcs / style",
    description:
      "Reinforced seams, bar-tacked stress points, corporate uniforms, and durable hardware.",
    image: "/images/private-label-finishing.jpg",
    alt: "Heavyweight twill and workwear trims",
  },
];

export interface FacilityHighlight {
  code: string;
  name: string;
  location: string;
  focus: string;
  machines: string;
  monthlyCapacity: string;
  image: string;
  alt: string;
}

export const facilityHighlights: FacilityHighlight[] = [
  {
    code: "Production Floor",
    name: "Cut-and-Sew Floor",
    location: "1, Alawode Street, Kilo, Surulere, Lagos",
    focus: "Bulk cut-and-sew lines for knitwear, streetwear, uniforms, and tailoring.",
    machines: "48 sewing & cutting stations",
    monthlyCapacity: "18,000+ pcs / month",
    image: "/images/sewing-production-line.jpg",
    alt: "Surulere production floor with master tailors at sewing stations",
  },
  {
    code: "Pattern Studio",
    name: "Pattern, Grading & Sample Studio",
    location: "1, Alawode Street, Kilo, Surulere, Lagos",
    focus: "Pattern drafting, fit samples, resortwear, and XS to XXL grading.",
    machines: "16 pattern & sample stations",
    monthlyCapacity: "3,500+ sample & capsule pcs",
    image: "/images/lagos-atelier-lookbook.jpg",
    alt: "Surulere atelier showroom with blazers and resortwear on a garment rail",
  },
  {
    code: "Finishing Bay",
    name: "Quality & Finishing Bay",
    location: "1, Alawode Street, Kilo, Surulere, Lagos",
    focus: "Measurement checks, steam pressing, private-label tagging, and carton packing.",
    machines: "28 finishing & pressing stations",
    monthlyCapacity: "14,000+ finished pcs / month",
    image: "/images/qc-finishing-bay.jpg",
    alt: "Surulere quality control and finishing bay",
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const productionFaqs: FaqItem[] = [
  {
    question: "What is your minimum order quantity?",
    answer:
      "Our standard minimum is 50 pieces per style split across XS to XXL sizes. For woven private-label runs and corporate uniforms, 100+ pieces unlock volume discounts.",
  },
  {
    question: "Do I need a tech pack before requesting a quote?",
    answer:
      "No. A tech pack speeds up costing, but our Surulere Pattern Studio can draft patterns from a physical sample, sketch, or clear brief.",
  },
  {
    question: "Can I supply my own fabric, or do you source materials?",
    answer:
      "Both. We run Cut-Make-Trim (CMT) with your supplied fabric rolls as well as full-package production using vetted cotton, linen, twill, and trim suppliers.",
  },
  {
    question: "How do I track my order once production starts?",
    answer:
      "Every order receives a Job Code and printable Job Ticket so you can follow progress across pattern making, cutting, sewing, inspection, and dispatch.",
  },
];
