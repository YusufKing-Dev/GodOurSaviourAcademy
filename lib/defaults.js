// Default website content. Everything here can be changed by the administrator
// in Admin -> Website content. Values saved in the database override these.
// Only facts supplied by the school are used. Nothing here invents founders,
// awards, accreditation or achievements.

export const DEFAULTS = {
  schoolName: 'God Our Saviour Academy',
  motto: 'Power of Wisdom',
  logo: '/images/logo.webp',
  stamp: '',

  heroTitle: 'Power of Wisdom',
  heroText:
    'God Our Saviour Academy nurtures learners from Creche to Senior Secondary, with Adult Education and vocational training, helping every child grow in knowledge, character and confidence.',
  heroImage: '/images/hero.webp',
  heroImageAlt: 'The God Our Saviour Academy school building and signboard',

  welcome:
    'Welcome to God Our Saviour Academy. We are glad you are here. Our doors are open to parents, guardians and learners who want an education that builds the whole child.',

  aboutIntro:
    'God Our Saviour Academy was established on 11th June, 2016, with a vision of making quality education accessible to learners and helping children develop the knowledge, skills and values they need to succeed in life.',
  aboutImage: '/images/gallery/library.webp',
  history:
    'God Our Saviour Academy was established on 11th June, 2016, with a vision of making quality education accessible to learners and helping children develop the knowledge, skills and values they need to succeed in life.\n\nGuided by our motto, \'Power of Wisdom,\' the academy is committed to nurturing learners academically, socially and personally. We believe that education goes beyond classroom learning; it involves developing confidence, creativity, discipline and practical abilities that prepare learners for the challenges and opportunities ahead.\n\nOur educational programmes span Creche, Kindergarten, Nursery, Primary, Junior and Senior Secondary education, alongside Adult Education and vocational training opportunities.\n\nAt God Our Saviour Academy, we remain committed to building a learning environment where every learner has the opportunity to grow, discover their potential and work towards a brighter future.',
  mission: 'Our Mission is to build children ability and make education accessible to all learners in their categories',
  vision: 'Our vision is to serve as the bedrock and role modern to all school around us, through building our learners in all areas of life.',
  philosophy:
    'We believe education goes beyond classroom learning. It involves developing confidence, creativity, discipline and practical abilities, so that every learner is prepared for the challenges and opportunities ahead.',
  approach:
    'Learners are taught in their own classes by teachers assigned to each class and subject. Learning materials, attendance and results are kept in the school\'s digital system so that parents, teachers and learners always know where they stand.',

  proprietorName: 'Prophet Dr. Adedayo Oluwagbenga Ademola (PhD)',
  proprietorTitle: 'Proprietor',
  proprietressName: 'Pastor (Mrs) Adedayo Dorcas Motunrayo',
  proprietressTitle: 'Proprietress',
  proprietorsPhoto: '/images/proprietors.webp',
  proprietorsMessage: '',

  whyChoose:
    'Power of Wisdom | Our motto guides how we teach: learning that builds knowledge, character and confidence.\nCreche to Senior Secondary | Children can grow with us from Creche through Kindergarten, Nursery, Primary, Junior and Senior Secondary.\nAdult Education | Learning opportunities are not limited to children.\nVocational training | Practical skills such as tailoring, solar design and installation, and animal husbandry.\nDigital learning | An online E-Library, computer-based tests, attendance and results, available to our learners.\nTwo branches | Two school locations so more families can reach us.',

  admissionInfo:
    'Parents and guardians can send an admission enquiry using the form on this page. The school office will review it and contact you on the phone number or email you provide.',
  admissionRequirements:
    'Completed admission enquiry form\nStudent\'s full name, date of birth and gender\nParent or guardian\'s contact details\nPreferred branch and class\nPrevious school details, if the learner has attended school before',

  hotline: '08062658609',
  otherPhones: '09014940800\n08025774018',
  email: '',
  facebook: '',
  instagram: '',
  whatsapp: '',

  notificationEmail: '',
  googleVerification: '',
  gaId: '',

  traitScale: '5 | Excellent degree of observable trait\n4 | Good level of observable trait\n3 | Fair but acceptable level of observable trait\n2 | Poor level of observable trait\n1 | No observable trait',
  maxCA: '40',
  maxExam: '60',
};

// What the administrator can edit. group: 'content' or 'system'
export const CONTENT_FIELDS = [
  { key: 'logo', label: 'School logo', type: 'image', group: 'content', help: 'PNG or WebP with a transparent background works best. It is never stretched.' },
  { key: 'stamp', label: 'School stamp', type: 'image', group: 'content', help: 'Upload the school stamp as a PNG with a transparent background. It is printed on result sheets and payment receipts. Until one is uploaded, no stamp is shown.' },
  { key: 'motto', label: 'School motto', type: 'text', group: 'content' },
  { key: 'heroTitle', label: 'Homepage headline', type: 'text', group: 'content' },
  { key: 'heroText', label: 'Homepage introduction', type: 'textarea', group: 'content' },
  { key: 'heroImage', label: 'Homepage main image', type: 'image', group: 'content', help: 'A wide photo works best. Replace it with any new photo of the school.' },
  { key: 'welcome', label: 'Welcome message', type: 'textarea', group: 'content' },
  { key: 'aboutIntro', label: 'About summary (homepage)', type: 'textarea', group: 'content' },
  { key: 'aboutImage', label: 'About section image', type: 'image', group: 'content' },
  { key: 'history', label: 'School history', type: 'textarea', rows: 12, group: 'content', help: 'Leave a blank line between paragraphs.' },
  { key: 'mission', label: 'Mission', type: 'textarea', group: 'content' },
  { key: 'vision', label: 'Vision', type: 'textarea', group: 'content' },
  { key: 'philosophy', label: 'Educational philosophy', type: 'textarea', rows: 5, group: 'content' },
  { key: 'approach', label: 'Academic approach', type: 'textarea', rows: 5, group: 'content' },
  { key: 'whyChoose', label: 'Why choose us', type: 'textarea', rows: 8, group: 'content', help: 'One point per line, written as: Title | Description' },
  { key: 'proprietorName', label: 'Proprietor name', type: 'text', group: 'content' },
  { key: 'proprietorTitle', label: 'Proprietor title', type: 'text', group: 'content' },
  { key: 'proprietressName', label: 'Proprietress name', type: 'text', group: 'content' },
  { key: 'proprietressTitle', label: 'Proprietress title', type: 'text', group: 'content' },
  { key: 'proprietorsPhoto', label: 'Proprietor and proprietress photo', type: 'image', group: 'content' },
  { key: 'proprietorsMessage', label: 'Welcome message from the proprietors', type: 'textarea', rows: 6, group: 'content', help: 'Optional. Shown beside their photo on the About page.' },
  { key: 'admissionInfo', label: 'Admission information', type: 'textarea', group: 'content' },
  { key: 'admissionRequirements', label: 'Admission requirements', type: 'textarea', rows: 6, group: 'content', help: 'One requirement per line.' },
  { key: 'hotline', label: 'Main phone number', type: 'text', group: 'content' },
  { key: 'otherPhones', label: 'Other phone numbers', type: 'textarea', rows: 3, group: 'content', help: 'One number per line.' },
  { key: 'email', label: 'Public email address (optional)', type: 'text', group: 'content' },
  { key: 'whatsapp', label: 'WhatsApp number (optional)', type: 'text', group: 'content', help: 'Digits only with country code, e.g. 2348062658609.' },
  { key: 'facebook', label: 'Facebook page link (optional)', type: 'text', group: 'content' },
  { key: 'instagram', label: 'Instagram link (optional)', type: 'text', group: 'content' },
  { key: 'notificationEmail', label: 'Email address that receives admission and contact notifications', type: 'text', group: 'content', help: 'Leave empty to turn email notifications off. Messages are still saved in the dashboard.' },
];
