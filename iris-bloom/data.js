// Fixed content: study topics, subtopics, suggested books, the weekly rhythm and badges.

export const TOPICS = [
  { id: 'cornea', name: 'Cornea', emoji: '💎', color: '#f6a5c0', subs: [
    'Anatomy & physiology', 'Bacterial keratitis', 'Fungal keratitis', 'Viral keratitis (HSV/HZO)', 'Acanthamoeba keratitis',
    'Corneal dystrophies', 'Corneal degenerations', 'Keratoconus & ectasia', 'Corneal cross-linking', 'Dry eye & ocular surface',
    'Limbal stem cell deficiency', 'Penetrating keratoplasty', 'DALK', 'DSAEK / DMEK', 'Graft rejection & failure',
    'Chemical injury', 'Corneal trauma', 'Eye banking'] },
  { id: 'refractive', name: 'Refractive surgery', emoji: '🔆', color: '#ffd28a', subs: [
    'Optics & aberrations', 'Patient selection & ectasia risk', 'PRK / LASEK', 'LASIK', 'SMILE / lenticule extraction',
    'Phakic IOLs (ICL)', 'Refractive lens exchange', 'Laser refractive complications', 'Enhancements', 'Presbyopia correction'] },
  { id: 'investigations', name: 'Investigations', emoji: '🔬', color: '#a8d8f0', subs: [
    'Placido topography', 'Scheimpflug tomography (Pentacam)', 'Pachymetry', 'Specular microscopy', 'AS-OCT',
    'Optical biometry', 'A-scan & immersion', 'Aberrometry', 'Confocal microscopy', 'Tear film tests (Schirmer, TBUT)',
    'Corneal scraping & stains'] },
  { id: 'cataract', name: 'Cataract & IOL', emoji: '🌙', color: '#c9b6f2', subs: [
    'Lens anatomy & cataract types', 'Pre-op evaluation', 'IOL power formulas', 'IOL calc after refractive surgery', 'Toric IOLs',
    'Multifocal / EDOF IOLs', 'Phaco machine & fluidics', 'Phaco techniques (chop, divide)', 'Capsulorhexis', 'MSICS',
    'Paediatric cataract', 'Difficult cases (small pupil, PXF, white)', 'PCR & dropped nucleus', 'Post-op complications', 'Endophthalmitis'] },
  { id: 'conjunctiva', name: 'Conjunctiva', emoji: '🌸', color: '#ffb7a8', subs: [
    'Infective conjunctivitis', 'Allergic eye disease (VKC/AKC)', 'Pterygium', 'OSSN', 'Cicatrising conjunctivitis (SJS, OCP)',
    'Conjunctival autograft & AMG'] },
  { id: 'lids', name: 'Lids', emoji: '👁️', color: '#b8e0c8', subs: [
    'Blepharitis & MGD', 'Lid malpositions', 'Ptosis', 'Lid tumours', 'Trichiasis'] },
  { id: 'retina', name: 'Retina', emoji: '🌅', color: '#f9c79a', subs: [
    'Diabetic retinopathy', 'Retinal detachment', 'Macular disease', 'CME after cataract'] },
  { id: 'glaucoma', name: 'Glaucoma', emoji: '💧', color: '#9fd3c7', subs: [
    'IOP & tonometry (corneal effects)', 'Angle closure', 'Steroid response', 'Glaucoma with cataract', 'Glaucoma after keratoplasty'] },
  { id: 'squint', name: 'Squint', emoji: '👀', color: '#d7c4e8', subs: [
    'Binocular vision basics', 'Amblyopia & anisometropia', 'Strabismus after refractive surgery'] },
  { id: 'other', name: 'Other', emoji: '✨', color: '#e5d3c2', subs: [
    'Uveitis', 'Neuro-ophthalmology', 'Ocular pharmacology', 'Optics & refraction', 'Community ophthalmology'] },
];
export const topicById = (id) => TOPICS.find((t) => t.id === id) || TOPICS[TOPICS.length - 1];

export const FLAGS = [
  { id: 'reading', name: 'Reading', emoji: '📖' },
  { id: 'revision', name: 'Revision', emoji: '🔁' },
  { id: 'notes', name: 'Notes making', emoji: '✍️' },
];
export const READS = [
  { id: 1, name: '1st time' },
  { id: 2, name: '2nd time' },
  { id: 3, name: '3rd time+' },
];

// Suggested books for a cornea, phaco and refractive fellowship. Total pages are left
// for her to type when she adds a book, because they differ between editions.
export const BOOKS = [
  { id: 'krachmer', title: 'Cornea', author: 'Krachmer, Mannis & Holland', topic: 'cornea', core: true, why: 'The main cornea reference for the fellowship.' },
  { id: 'smolin', title: "Smolin and Thoft's The Cornea", author: 'Foster, Azar & Dohlman', topic: 'cornea', why: 'Basic science and disease detail.' },
  { id: 'atlas', title: 'Cornea Atlas', author: 'Krachmer & Palay', topic: 'cornea', why: 'Pictures for slit-lamp recognition.' },
  { id: 'bcsc8', title: 'BCSC Section 8: External Disease and Cornea', author: 'AAO', topic: 'cornea', core: true, why: 'Short, exam-friendly and updated often.' },
  { id: 'kc', title: 'Keratoconus: Recent Advances in Diagnosis and Treatment', author: 'Alió (ed.)', topic: 'cornea', why: 'Ectasia, cross-linking and ring segments.' },
  { id: 'bcsc13', title: 'BCSC Section 13: Refractive Surgery', author: 'AAO', topic: 'refractive', core: true, why: 'The core refractive text.' },
  { id: 'azar', title: 'Refractive Surgery', author: 'Azar', topic: 'refractive', why: 'Detailed laser and phakic IOL chapters.' },
  { id: 'sinjab', title: 'Corneal Topography in Clinical Practice (Pentacam System)', author: 'Sinjab', topic: 'investigations', core: true, why: 'Reading Pentacam maps step by step.' },
  { id: 'bcsc3', title: 'BCSC Section 3: Clinical Optics and Vision Rehabilitation', author: 'AAO', topic: 'investigations', why: 'Optics behind topography, aberrations and IOLs.' },
  { id: 'bcsc11', title: 'BCSC Section 11: Lens and Cataract', author: 'AAO', topic: 'cataract', core: true, why: 'The core cataract text.' },
  { id: 'steinert', title: 'Cataract Surgery', author: 'Steinert', topic: 'cataract', why: 'Technique and complication chapters.' },
  { id: 'seibel', title: 'Phacodynamics', author: 'Seibel', topic: 'cataract', core: true, why: 'Fluidics and machine settings, clearly explained.' },
  { id: 'chang', title: 'Phaco Chop and Advanced Phaco Techniques', author: 'Chang', topic: 'cataract', why: 'Chop techniques and complicated cataracts.' },
  { id: 'fishkind', title: 'Complications in Phacoemulsification', author: 'Fishkind', topic: 'cataract', why: 'Avoiding and managing complications.' },
  { id: 'iolcalc', title: 'Intraocular Lens Calculations', author: 'Aramberri, Hoffer, Olsen, Savini & Shammas', topic: 'cataract', why: 'Formulas, post-refractive eyes and toric calculation.' },
  { id: 'kanski', title: "Kanski's Clinical Ophthalmology", author: 'Bowling', topic: 'other', core: true, why: 'Quick overview of any topic.' },
  { id: 'wills', title: 'The Wills Eye Manual', author: 'Wills Eye Hospital', topic: 'other', core: true, why: 'Fast reading after seeing a patient.' },
  { id: 'yanoff', title: 'Ophthalmology', author: 'Yanoff & Duker', topic: 'other', why: 'Broad reference for every subspecialty.' },
  { id: 'parsons', title: "Parsons' Diseases of the Eye", author: 'Sihota & Tandon', topic: 'other', why: 'Familiar basics revision.' },
  { id: 'khurana', title: 'Comprehensive Ophthalmology', author: 'Khurana', topic: 'other', why: 'Quick basics revision.' },
];

// Revision gaps in days after first reading: 1, 3, 7, 21 and 45 days.
export const REVISION_GAPS = [1, 3, 7, 21, 45];

// Recommended weekly rhythm for the fellowship (0 = Sunday). She can change it in Plan.
export const DEFAULT_RHYTHM = {
  1: { topic: 'cornea', text: 'Cornea: infections, dystrophies or ectasia' },
  2: { topic: 'cataract', text: 'Cataract & IOL: phaco techniques and fluidics' },
  3: { topic: 'refractive', text: 'Refractive: one procedure end to end' },
  4: { topic: 'investigations', text: 'Investigations: read 3 topography maps or biometry printouts' },
  5: { topic: 'cornea', text: 'Cornea: keratoplasty (PK, DALK, EK)' },
  6: { topic: 'cataract', text: 'IOL calculations or a complication chapter' },
  0: { topic: 'other', text: 'Revision day: due revisions + mistake notebook' },
};

export const MOODS = ['😭', '😢', '😟', '😕', '😐', '🙂', '😊', '😄', '🥰', '🤩'];

export const BADGES = [
  { id: 'first', emoji: '🌱', name: 'First step', desc: 'Log your first study session' },
  { id: 'study7', emoji: '🔥', name: 'On fire', desc: '7-day study streak' },
  { id: 'study30', emoji: '🏆', name: 'Unstoppable', desc: '30-day study streak' },
  { id: 'pages100', emoji: '📖', name: 'Bookworm', desc: 'Read 100 pages' },
  { id: 'pages1000', emoji: '📚', name: 'Library', desc: 'Read 1000 pages' },
  { id: 'cornea10', emoji: '👑', name: 'Cornea queen', desc: '10 cornea sessions' },
  { id: 'phaco10', emoji: '🌙', name: 'Phaco pro', desc: '10 cataract & IOL sessions' },
  { id: 'laser10', emoji: '🔆', name: 'Laser lady', desc: '10 refractive sessions' },
  { id: 'quiz10', emoji: '🧠', name: 'Quiz whiz', desc: 'Finish 10 daily quizzes' },
  { id: 'perfect', emoji: '💯', name: 'Perfect 10', desc: 'Score 10/10 in a daily quiz' },
  { id: 'fixer', emoji: '✅', name: 'Mistake fixer', desc: 'Master 10 mistakes' },
  { id: 'pearls30', emoji: '🦪', name: 'Pearl collector', desc: 'Write 30 pearls of the day' },
  { id: 'cases10', emoji: '🩺', name: 'Case closed', desc: 'Read up on 10 patients' },
  { id: 'rev20', emoji: '🔁', name: 'Revision ninja', desc: 'Finish 20 revisions' },
  { id: 'water7', emoji: '💧', name: 'Hydration hero', desc: '7-day water streak' },
  { id: 'sleep7', emoji: '😴', name: 'Sleeping beauty', desc: '7-day sleep streak' },
  { id: 'photo1', emoji: '📸', name: 'Food critic', desc: 'Analyse your first meal photo' },
  { id: 'meals50', emoji: '🍱', name: 'Foodie', desc: 'Log 50 meals' },
  { id: 'protein5', emoji: '🥚', name: 'Protein princess', desc: 'Hit your protein target on 5 days' },
  { id: 'weigh10', emoji: '⚖️', name: 'Steady', desc: 'Log your weight 10 times' },
  { id: 'backup', emoji: '💾', name: 'Safe & sound', desc: 'Make your first backup' },
  { id: 'perfectday', emoji: '🌟', name: 'Perfect day', desc: 'Tick every item on the daily checklist' },
];
