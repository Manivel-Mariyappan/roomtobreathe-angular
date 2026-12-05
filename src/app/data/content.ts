// Site copy and settings.
// TODO: therapist names and credentials, the in-person address, phone/WhatsApp, social links, form endpoint and payment links (REQUIREMENTS.md §9)
import {
  Booking,
  Concern,
  Faq,
  InPersonInfo,
  PolicyItem,
  Service,
  SessionMode,
  Site,
  Therapist,
} from './models';

export const SITE: Site = {
  name: 'Room to Breathe',
  tagline: 'A safe space to pause, heal and grow.',
  url: 'https://www.roomtobreathe.in',
  email: 'roomtobreathe.connect@gmail.com',
  phone: '+91 97869 95053',
  whatsapp: '919786995053', // country code + number, no spaces, for wa.me links
  city: 'Chennai',
  region: 'Tamil Nadu',
  country: 'India',
  hours: 'Sessions by appointment',
  social: {
    instagram: '',
    linkedin: '',
    facebook: '',
    youtube: '',
  },
  formEndpoint: '',
  // optional: a GA4 id such as 'G-XXXXXXX'; visits are also counted in the admin Reports
  analyticsId: '',
  freeIntroCall: true,
};

export const MODE_LABELS: Record<SessionMode, string> = {
  online: 'Online video',
  in_person: 'In person',
};

// Starting team. The admin can edit these, add more and set each one's hours.
// The names are placeholders until the real profiles are in (REQUIREMENTS.md §9).
export const THERAPISTS: Therapist[] = [
  {
    id: 'th-lead',
    name: 'Lead therapist',
    role: 'Counselling Psychologist & Founder',
    credentials: '',
    rciNumber: '',
    bio: [
      'Every person who reaches out brings a story that deserves patience and care. Our work is grounded in warmth, trust and respect, and in the belief that change becomes possible when people feel truly heard.',
      "We draw on evidence-informed approaches, including Cognitive Behavioural Therapy, mindfulness-based practices and behavioural activation, and adapt them to each person's pace, culture and circumstances.",
    ],
    focus: [
      'Anxiety & stress',
      'Low mood & depression',
      'Relationships & family',
      'Child & adolescent development',
      "Women's mental health",
      'Workplace well-being',
    ],
    languages: ['English', 'Tamil'],
    services: ['individual-therapy', 'couple-therapy', 'quick-clarity-connect', 'discovery-call'],
    modes: ['online', 'in_person'],
    weekly: {
      mon: ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'],
      tue: ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'],
      wed: ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'],
      thu: ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'],
      fri: ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'],
      sat: ['10:00', '11:30', '13:00'],
      sun: [],
    },
    daysOff: [],
    active: true,
    order: 1,
    payoutPercent: 0, // the owner, so no payout
  },
  {
    id: 'th-associate',
    name: 'Associate therapist',
    role: 'Counselling Psychologist',
    credentials: '',
    rciNumber: '',
    bio: [
      'A calm, steady presence for people working through stress, worry and change. Sessions are practical and paced gently, with space to talk things through.',
    ],
    focus: ['Anxiety & stress', 'Low mood & depression', 'Academic & career stress'],
    languages: ['English', 'Tamil', 'Hindi'],
    services: ['individual-therapy', 'quick-clarity-connect', 'discovery-call'],
    modes: ['online'],
    weekly: {
      mon: [],
      tue: ['16:00', '17:30', '19:00'],
      wed: [],
      thu: ['16:00', '17:30', '19:00'],
      fri: [],
      sat: ['10:00', '11:30', '14:00', '15:30'],
      sun: ['10:00', '11:30'],
    },
    daysOff: [],
    active: true,
    order: 2,
    payoutPercent: 60, // associate keeps 60% of each session fee
  },
];

// TODO: placeholder address until the practice confirms the real one (REQUIREMENTS.md §9)
export const IN_PERSON: InPersonInfo = {
  location: 'Anna Nagar, Chennai',
  address: 'No. 14, 3rd Avenue, Anna Nagar East, Chennai 600102',
  mapUrl:
    'https://www.google.com/maps/search/?api=1&query=3rd+Avenue+Anna+Nagar+East+Chennai+600102',
  note: 'The full address is shared with your booking confirmation.',
  rooms: 1,
};

export const SERVICES: Service[] = [
  {
    slug: 'individual-therapy',
    name: 'Individual Therapy',
    short: 'A space to pause, breathe, be heard and reconnect with yourself.',
    duration: '60 min',
    price: 2000,
    featured: true,
    badge: 'Recommended start',
    icon: 'user',
    points: [
      'One-to-one, online or in person',
      'Tailored to your goals and pace',
      'Evidence-informed approaches',
      'Suitable for adults and adolescents',
    ],
    description: [
      'Life can sometimes feel overwhelming, and having a space to pause, reflect and express yourself can make a meaningful difference.',
      'At Room to Breathe, we offer private and personalised individual therapy sessions in a safe, confidential and non-judgmental environment. Whether you are navigating emotional challenges, stress, anxiety, relationship concerns or seeking greater self-awareness and personal growth, therapy provides an opportunity to explore your thoughts and feelings with professional guidance and compassionate support.',
      'Connect with our therapist to better understand yourself, develop healthier coping strategies and work towards lasting emotional well-being.',
    ],
    closing: 'Book your session and give yourself the space to breathe, be heard and grow.',
    forWhom: [
      'You feel anxious, low, stuck or overwhelmed',
      'You are going through a transition, loss or difficult period',
      'You want to understand your patterns and grow',
      'You would like steady, ongoing support',
    ],
    durationIso: 'PT60M',
    minutes: 60,
    modes: ['online', 'in_person'],
    active: true,
    order: 1,
  },
  {
    slug: 'couple-therapy',
    name: 'Couple Therapy',
    short: 'Growing together through understanding, connection and love.',
    duration: '60 min',
    price: 3000,
    featured: false,
    badge: '',
    icon: 'users',
    points: [
      'Both partners, one shared session',
      'Communication & conflict support',
      'Neutral, non-blaming space',
      'For couples at any stage',
    ],
    description: [
      'Every relationship is a journey of learning, understanding and growing together. Whether you are navigating challenges or simply wish to deepen your connection, every relationship deserves care, attention and the space to flourish.',
      'At Room to Breathe, we believe that with mutual understanding, open communication and a willingness to grow together, relationships can evolve into more meaningful and fulfilling connections. Take the first step towards nurturing your bond, rediscovering your connection and building a stronger future together.',
    ],
    closing:
      'Because every beautiful connection begins with the willingness to understand each other.',
    forWhom: [
      'Arguments keep repeating without resolution',
      'You feel distant, unheard or disconnected',
      'Trust has been shaken',
      'You are preparing for marriage or a big life change together',
    ],
    durationIso: 'PT60M',
    minutes: 60,
    modes: ['online', 'in_person'],
    active: true,
    order: 2,
  },
  {
    slug: 'quick-clarity-connect',
    name: 'Quick Clarity Connect',
    short:
      'A brief, focused space to gain clarity, explore concerns and receive professional guidance.',
    duration: '30 min',
    price: 1500,
    featured: false,
    badge: 'A gentle first step',
    icon: 'sparkle',
    points: [
      'A short, focused conversation',
      'Clarity on a single concern',
      'Guidance on next steps',
      'Ideal if you are unsure where to begin',
    ],
    description: [
      'Sometimes, a brief conversation can help bring clarity to what feels overwhelming. Quick Clarity Connect offers a short, focused online session where you can express your concerns, organise your thoughts and receive professional psychological guidance.',
      'Whether you need clarity on a personal concern, emotional support or direction on the next steps to take, this session provides an opportunity to connect with a therapist in a supportive and confidential space.',
    ],
    closing:
      'A little time, a meaningful conversation and the right guidance to help you move forward.',
    forWhom: [
      'You are new to therapy and want to start small',
      'You have one specific question or decision',
      'You want to know whether ongoing therapy would help',
      'You need a focused check-in between sessions',
    ],
    durationIso: 'PT30M',
    minutes: 30,
    modes: ['online'],
    active: true,
    order: 3,
  },
  {
    slug: 'discovery-call',
    name: 'Free Discovery Call',
    short: 'A free 15-minute call to ask questions and see if we are the right fit.',
    duration: '15 min',
    price: 0,
    featured: false,
    badge: 'Free',
    icon: 'phone',
    points: [
      'Free, with no obligation to book',
      'A short video call with a therapist',
      'Ask about how we work, fees and fit',
      'One free call per person',
    ],
    description: [
      'Starting therapy is a big step, and it helps to know who you will be talking to. The discovery call is a short, free conversation to ask your questions, share a little about what brings you here, and get a feel for how we work.',
      'It is not a therapy session, so there is no pressure to go into detail. At the end, if it feels right, we will help you choose the service and therapist that suit you best.',
    ],
    closing: 'Book a free call and take the first step at your own pace.',
    forWhom: [
      'You are new to therapy and unsure what to expect',
      'You want to check the fit with a therapist before booking',
      'You have questions about fees, formats or confidentiality',
      'You are reaching out for a family member and want guidance',
    ],
    durationIso: 'PT15M',
    minutes: 15,
    modes: ['online'],
    active: true,
    order: 4,
  },
];

export const BOOKING: Booking = {
  daysAhead: 21,
  minNoticeHours: 24,
  paymentLinks: {
    'individual-therapy': '',
    'couple-therapy': '',
    'quick-clarity-connect': '',
  },
  upiId: '',
};

export const CONCERNS: Concern[] = [
  {
    slug: 'anxiety-stress',
    name: 'Anxiety & Stress',
    icon: 'wind',
    card: "When your mind won't switch off and everyday demands feel like too much.",
    keywords: 'anxiety stress worry panic overthinking restless nervous tension overwhelmed',
    lead: "When your mind doesn't seem to switch off, even when everything around you is quiet.",
    intro: [
      'Do you find yourself constantly thinking about what might happen, replaying conversations or worrying about things beyond your control? Perhaps you feel restless, overwhelmed or unable to relax, even when there is no obvious reason.',
      'Sometimes, the mind gets caught in a cycle of thoughts that makes even simple everyday situations feel exhausting.',
    ],
    signs: [
      'You find yourself overthinking situations, conversations or decisions long after they have passed.',
      'You often worry about what might happen, even when there is no immediate reason to be concerned.',
      'You struggle to relax because your mind always seems to find something to think about.',
      'You feel restless, uneasy or on edge, sometimes without knowing exactly why.',
      'Small responsibilities or unexpected changes feel more overwhelming than they used to.',
      'You experience moments of intense anxiety, panic or a sense that things are becoming too much.',
      'You find it difficult to be present because your thoughts are constantly somewhere else.',
    ],
    understanding: [
      "Anxiety is more than just worrying. It is often the mind and body's response to situations perceived as uncertain, threatening or overwhelming.",
      'Sometimes, this response can remain active even when there is no immediate danger. You may find yourself anticipating problems, preparing for the worst or feeling the need to stay in control of situations.',
      'Stress, on the other hand, can build when the demands of everyday life begin to feel greater than the resources you have to manage them. When these experiences continue over time, they can affect your thoughts, emotions, physical well-being and everyday functioning.',
      'Understanding these patterns is an important part of recognising what you are experiencing and what you may need.',
    ],
    helps: [
      'Recognise the situations, thoughts and experiences that trigger anxiety and stress.',
      'Understand recurring thought patterns and the ways they influence your emotions and responses.',
      'Explore the underlying concerns, fears or expectations that may be contributing to your distress.',
      'Develop healthier ways of responding to uncertainty and everyday pressures.',
      'Build practical strategies to manage overwhelming thoughts and emotional reactions.',
      'Strengthen your ability to cope with challenging situations with greater awareness and confidence.',
    ],
    note: "Therapy is not about making every worry disappear or expecting yourself to remain calm all the time. It is about developing a better understanding of yourself and finding ways to respond to life's challenges with greater flexibility.",
    approaches: [
      {
        title: 'Cognitive Behavioural Therapy',
        text: 'Notice anxious thought loops and practise more balanced, flexible ways of responding.',
      },
      {
        title: 'Mindfulness & grounding',
        text: "Calm the body's alarm system and return to the present moment.",
      },
      {
        title: 'Gradual exposure',
        text: 'Gently and safely face what you have been avoiding, one small step at a time.',
      },
    ],
    closing:
      "You don't have to figure everything out on your own. Sometimes, having a space to slow down, make sense of what you're feeling and explore what might help can be a meaningful place to begin.",
    cards: [],
    cardsTitle: '',
    helpIntro:
      'Therapy provides a supportive space to slow down, make sense of your experiences and understand what may be contributing to your anxiety and stress. Together, you can:',
    closingTitle: 'You deserve a space to pause.',
    service: 'individual-therapy',
  },
  {
    slug: 'depression-mood-concerns',
    name: 'Depression & Mood Concerns',
    icon: 'cloud',
    card: 'Gentle, steady support for low mood, persistent sadness and feeling unlike yourself.',
    keywords: 'depression low mood sad sadness empty hopeless tired unmotivated numb',
    lead: "When things don't feel quite the same, and even the simplest days seem harder to get through.",
    intro: [
      'There may be days when you struggle to find the energy to do things you once enjoyed, feel disconnected from the people around you or find yourself carrying an emotional heaviness that is difficult to explain.',
      "Sometimes, it isn't about one particular event or something that has gone wrong. You may simply find yourself feeling low, unmotivated, emotionally drained or unlike the person you used to be.",
      'You might continue with your everyday responsibilities while quietly struggling with what is happening within you. And sometimes, finding the words to explain how you feel can be just as difficult as experiencing it.',
    ],
    signs: [
      'You often feel low, empty or emotionally heavy, even when you cannot identify a particular reason.',
      'You find it difficult to get started with everyday activities, even when they seem simple.',
      'You feel emotionally disconnected from people around you, even when you are not physically alone.',
      'You find yourself going through the motions of everyday life without feeling fully present or engaged.',
      'Things you once enjoyed no longer seem as interesting or fulfilling as they used to.',
      'You experience frequent feelings of sadness, hopelessness, guilt or self-doubt.',
      'Your sleep, appetite, energy levels or ability to concentrate seem different from before.',
    ],
    understanding: [
      'Depression is more than occasional sadness or having a difficult day. It can influence the way you experience yourself, your relationships and the world around you.',
      'Sometimes, it may show up as persistent sadness or emotional heaviness. At other times, it may feel like emptiness, loss of interest, exhaustion or a sense of disconnection from things that once mattered to you.',
      'Mood can also be influenced by life experiences, ongoing stress, relationships, significant changes and personal circumstances. Not every period of low mood is depression, and emotional difficulties can look different from one person to another.',
      'When these experiences begin to persist or interfere with everyday functioning, it may become difficult to understand what is happening or find a way forward on your own. Recognising and making sense of these experiences is an important first step.',
    ],
    helps: [
      'Explore the experiences and circumstances that may be contributing to your emotional difficulties.',
      'Understand recurring patterns of thoughts, feelings and behaviours that influence your mood.',
      'Work through difficult emotions, unresolved experiences and feelings that may have been difficult to express.',
      'Recognise unhelpful patterns of self-criticism, guilt and negative self-perception.',
      'Gradually reconnect with activities, relationships and experiences that bring meaning to your life.',
      'Build greater self-understanding, emotional awareness and confidence in navigating difficult periods.',
    ],
    note: 'Therapy is not about forcing yourself to feel positive or expecting everything to change overnight. It is about having the space to understand what you are going through and find ways to move forward at a pace that feels manageable.',
    approaches: [
      {
        title: 'Cognitive Behavioural Therapy',
        text: 'Gently notice the thought patterns that weigh on you and explore more supportive ways of responding.',
      },
      {
        title: 'Mindfulness-based practices',
        text: 'Learn to stay present with difficult emotions, creating space for awareness without judgment.',
      },
      {
        title: 'Behavioural activation',
        text: 'Take small, meaningful steps toward activities and routines that support energy, connection and purpose.',
      },
    ],
    closing:
      "You don't have to wait until things become unbearable to seek support. Whatever you have been carrying, your feelings deserve to be understood, not dismissed.",
    cards: [],
    cardsTitle: '',
    helpIntro:
      'Therapy offers a supportive and non-judgmental space to explore what you have been experiencing, understand your emotional needs and gradually reconnect with yourself. Together, you can:',
    closingTitle: 'You deserve to feel like yourself again.',
    service: 'individual-therapy',
  },
  {
    slug: 'relationships-family',
    name: 'Relationships & Family',
    icon: 'rings',
    card: 'Support with communication, conflict, marriage and family dynamics.',
    keywords:
      'relationship relationships marriage couple partner spouse family parents conflict trust communication divorce in-laws',
    lead: 'When the connections that matter to you become difficult to navigate.',
    intro: [
      'Relationships can bring love, belonging and a sense of connection, but they can also bring misunderstandings, unmet expectations and emotional challenges. Sometimes, conversations become difficult, differences turn into repeated conflicts or you find yourself feeling unheard or emotionally distant from someone who matters to you.',
      'Whether it involves your partner, spouse, parents, children or other family members, navigating these relationships can leave you feeling emotionally exhausted or unsure of how to move forward.',
    ],
    signs: [
      'You find it difficult to communicate your feelings or express what you need in a relationship.',
      'Small disagreements often turn into repeated arguments or unresolved conflicts.',
      'You feel unheard, misunderstood or emotionally disconnected from someone close to you.',
      'You struggle with expectations, trust, insecurity or feelings of disappointment in your relationships.',
      "You put others' needs before your own, often at the expense of your emotional well-being.",
      'Family responsibilities, differences in values or generational expectations create tension.',
      'You feel caught between keeping a relationship and protecting your own well-being.',
    ],
    understanding: [
      'Relationships are shaped by our experiences, expectations, communication styles, emotional needs and the ways we have learned to connect with others.',
      'In marriages and intimate relationships, challenges involving trust, communication, intimacy, commitment and shared responsibilities can affect the sense of connection between partners.',
      'Family relationships bring their own complexities. Differences in values, generational expectations, boundaries and responsibilities may create tension, even when there is care and affection within the family.',
      'At times, you may also find yourself repeating familiar patterns without fully understanding why. Understanding these patterns can help you recognise your needs and explore healthier ways of relating to others.',
    ],
    cards: [
      {
        title: 'Couples therapy',
        text: 'Strengthen communication, rebuild trust and navigate conflict together in a calm, supportive space.',
      },
      {
        title: 'Marriage counselling',
        text: 'Reconnect with your partner, work through life transitions and build a healthier, lasting partnership.',
      },
      {
        title: 'Family therapy',
        text: 'Improve understanding and healthy dynamics between family members, so everyone feels heard.',
      },
    ],
    helps: [
      'Understand your emotional needs, expectations and patterns within relationships.',
      'Explore recurring conflicts, misunderstandings and communication difficulties.',
      'Develop healthier ways of expressing your thoughts, feelings and boundaries.',
      'Work through hurt, disappointment, trust difficulties and emotional disconnection.',
      'Understand family dynamics and the influence of roles, responsibilities and expectations.',
      'Explore what healthy, respectful and meaningful connection looks like for you.',
    ],
    note: 'Therapy is not about deciding who is right or wrong, or asking you to maintain relationships at any cost. It is about understanding yourself and your relationships better, and making thoughtful choices about how you wish to move forward.',
    closing:
      "You can care deeply about the people in your life and still find certain relationships difficult. You don't have to navigate every relationship challenge without support.",
    service: 'couple-therapy',
    approaches: [],
    cardsTitle: 'Support for the relationships that matter',
    helpIntro:
      'Therapy offers a supportive space to explore relationship difficulties and reflect on the patterns that may be influencing them. Together, you can:',
    closingTitle: 'Your relationships matter. So do you.',
  },
  {
    slug: 'child-adolescent-development',
    name: 'Child & Adolescent Development',
    icon: 'sprout',
    card: 'Guidance for children, teenagers and the parents who care for them.',
    keywords:
      'child children kids teen teenager adolescent parenting school behaviour learning development adhd',
    lead: 'Growing up comes with its own questions, challenges and discoveries.',
    intro: [
      'Childhood and adolescence are important stages of growth, filled with changes in emotions, behaviour, learning, relationships and the way young people understand themselves and the world around them.',
      'While every child develops at their own pace, there may be times when you notice changes in behaviour, difficulties with learning, emotional struggles or challenges in interacting with others. As a parent or caregiver, knowing how to respond can sometimes feel overwhelming.',
      'Whether you are a parent seeking guidance or a young person trying to make sense of your experiences, the right support can make a meaningful difference.',
    ],
    signs: [
      'Your child experiences frequent emotional outbursts, difficulty managing frustration or expressing feelings.',
      "You notice differences in your child's communication, social interaction, attention or learning.",
      'Your child finds it difficult to adjust to changes, new environments or everyday routines.',
      'You have concerns about developmental milestones, behavioural patterns or age-related expectations.',
      'Your adolescent seems increasingly withdrawn, irritable or emotionally distant.',
      'Your child or teenager struggles with self-esteem, peer relationships, academic pressure or fitting in.',
      "You feel unsure how to understand your child's behaviour or respond to their needs.",
    ],
    understanding: [
      'Childhood and adolescence involve continuous development across emotional, social, cognitive, behavioural and physical areas. These abilities develop over time and may look different from one child to another.',
      "Sometimes, developmental differences, learning difficulties, emotional challenges or behavioural concerns may begin to affect a child's everyday functioning. Changes in family circumstances, school, peers and expectations can also influence how young people respond to the world.",
      'Adolescence, in particular, can bring significant emotional changes as young people explore identity, develop independence and navigate more complex relationships.',
      'Early identification of concerns and appropriate support can help children and adolescents build skills and confidence and navigate their experiences more effectively.',
    ],
    cards: [
      {
        title: 'Early childhood',
        text: 'Emotional expression, behavioural concerns, developmental differences and early social skills.',
      },
      {
        title: 'Middle childhood',
        text: 'Learning-related concerns, attention, emotional regulation, peer relationships and confidence.',
      },
      {
        title: 'Adolescence',
        text: 'Identity, self-esteem, emotional changes, academic pressure, independence and relationships.',
      },
    ],
    helps: [
      'Develop awareness of their emotions and learn age-appropriate ways to express them.',
      'Strengthen emotional regulation, coping and behavioural skills.',
      'Build communication, social interaction and interpersonal skills.',
      'Develop confidence, self-esteem and a healthier understanding of themselves.',
      'Navigate friendships, school experiences and everyday interactions.',
      'Adapt more easily to changes and transitions.',
    ],
    note: "Parents and caregivers also receive guidance to understand their child's needs and create a supportive environment at home. The focus is never on expecting every child to develop in the same way, but on helping each child progress at their own pace.",
    closing:
      "Understanding your child's needs often begins with asking questions, noticing changes and seeking the right guidance. You don't have to figure everything out on your own.",
    approaches: [],
    cardsTitle: 'Support for different stages of growing up',
    helpIntro:
      "Depending on the child's age and needs, therapy may involve the child or adolescent and their parents or caregivers. Young people can begin to:",
    closingTitle: 'Every child deserves the opportunity to grow.',
    service: 'individual-therapy',
  },
  {
    slug: 'womens-mental-health',
    name: "Women's Mental Health",
    icon: 'heart',
    card: 'Postpartum, hormonal changes, social pressure and finding your own voice.',
    keywords: 'women woman postpartum pregnancy mother motherhood hormonal pcos menopause pressure',
    lead: 'In the midst of everything you carry, there is space for you too.',
    intro: [
      'Many women hold a great deal at once: careers, caregiving, family expectations, changing bodies and the quiet pressure to keep everything together. It is easy for your own needs to slip to the end of the list.',
      'Therapeutic support here is warm, collaborative and unhurried. Sessions are held online from a space that feels safe to you, or in person in Chennai, with guidance that respects your life, your pace and your boundaries.',
    ],
    signs: [
      'You feel stretched thin between the roles and responsibilities you carry.',
      'Since becoming a mother, you have felt anxious, low, overwhelmed or unlike yourself.',
      'Hormonal changes seem to affect your mood, sleep, energy or sense of self.',
      'Expectations from family, work or social media leave you feeling not enough.',
      'You find it hard to say no, set boundaries or ask for what you need.',
      'You feel guilty when you take time for yourself.',
      'You have lost touch with your own voice, wants or sense of direction.',
    ],
    understanding: [
      "Women's emotional well-being is shaped by biological, psychological and social experiences that are often overlooked or minimised.",
      'Life stages such as pregnancy, the postpartum period, perimenopause and menopause, and conditions such as PCOS, can bring real shifts in mood, energy and sleep. These experiences are valid and deserve care, not dismissal.',
      'Social and cultural expectations can also weigh heavily: to care for others first, to stay agreeable, to manage everything without complaint. Over time, this can lead to exhaustion, resentment or a quiet loss of self.',
      'Therapy offers a place to understand these influences and to reconnect with what you feel, need and want.',
    ],
    cards: [
      {
        title: 'Postpartum support',
        text: 'Becoming a parent can bring joy alongside exhaustion, worry and unexpected emotions. Together we make space for all of it, at your pace.',
      },
      {
        title: 'Hormonal health',
        text: 'Hormonal shifts can affect mood, sleep and energy. Therapy offers understanding and practical tools to help you feel more like yourself.',
      },
      {
        title: 'Social pressures',
        text: 'Expectations from family, work and social media can feel heavy. Explore what matters to you and build confidence in your own voice.',
      },
      {
        title: 'Self-recognition',
        text: 'Before anything can change, it helps to notice what you need. We gently name your feelings, limits and wants, so you can recognise them as your own.',
      },
    ],
    helps: [
      'Make sense of emotional changes linked to motherhood, hormones or life transitions.',
      'Explore the pressures and expectations that shape how you feel about yourself.',
      'Set and hold healthier boundaries without guilt.',
      'Recognise your strengths and rebuild confidence in your own decisions.',
      'Develop practical ways to rest, recover and care for yourself.',
      'Reconnect with your own needs, values and sense of direction.',
    ],
    note: 'You do not have to have it all figured out, and there is no rush. Healing happens at the pace that feels right for you.',
    closing:
      'Reach out to begin a gentle, confidential conversation about what you need. Room to breathe, whenever you are ready.',
    approaches: [],
    cardsTitle: 'Areas we support',
    helpIntro:
      'Therapy can be a place to reconnect with your voice, set boundaries and rebuild confidence. Together, you can:',
    closingTitle: 'You deserve to be there for yourself too.',
    service: 'individual-therapy',
  },
  {
    slug: 'trauma-grief-loss',
    name: 'Trauma, Grief & Loss',
    icon: 'candle',
    card: 'A careful, unhurried space for painful experiences and losses that stay with you.',
    keywords: 'trauma grief loss bereavement death ptsd abuse breakup miscarriage memories',
    lead: 'Some experiences change us in ways that are difficult to put into words.',
    intro: [
      'There are experiences in life that leave an impact long after the moment has passed. A painful memory, a difficult relationship, an unexpected loss or something you never had the chance to process can continue to affect the way you feel, think and relate to the world around you.',
      'Sometimes, grief comes in waves. At other times, it may feel like an emptiness that is difficult to explain. And sometimes, simply putting what you have been through into words can feel overwhelming.',
    ],
    signs: [
      'Certain memories or experiences continue to affect you, even when you try not to think about them.',
      'You avoid people, places or situations that remind you of something painful.',
      'You experience sudden waves of sadness, anger, guilt or emotions that are difficult to understand.',
      'You struggle to accept the absence of someone or something that once held an important place in your life.',
      'You feel emotionally disconnected, numb or distant from people and experiences around you.',
      'You find it difficult to trust others, feel safe or allow yourself to become close to people.',
      'You feel caught between wanting to move forward and a part of you still holding on to what happened.',
    ],
    understanding: [
      'Trauma, grief and loss are deeply personal experiences. Although they are different, they can overlap and influence the way you experience yourself, your emotions and your relationships.',
      'Trauma is less about the event itself and more about its impact: when something overwhelms our ability to cope, the mind and body may stay on alert long afterwards, showing up as intrusive memories, avoidance, numbness or feeling constantly on guard.',
      'Grief is the natural response to losing someone or something that mattered, whether through death, the end of a relationship, a pregnancy loss, a move or a change in health. There is no correct timeline and no right way to grieve.',
      'With the right support, painful experiences can gradually be held with more steadiness, so they no longer define the present.',
    ],
    helps: [
      'Build a sense of safety and steadiness before exploring difficult memories.',
      'Learn grounding skills to manage overwhelming emotions, flashbacks or numbness.',
      'Make sense of your reactions as understandable responses, not personal failings.',
      'Process grief in your own way, including the feelings that are hard to say out loud.',
      'Gently reduce avoidance and reconnect with people, places and activities that matter.',
      'Find ways to honour what was lost while making room for life to continue.',
    ],
    note: "You don't have to rush your healing or have the right words for everything you feel. You deserve a space where your experiences can be heard, understood and approached with care.",
    closing:
      "Some experiences take time to understand. Some losses leave an absence that cannot simply be filled. When you're ready, make space for yourself.",
    approaches: [],
    cards: [],
    cardsTitle: '',
    helpIntro:
      'Our work is trauma-informed: we go at your pace, prioritise your sense of safety and never push you to share more than you are ready to. Together, you can:',
    closingTitle: "You don't have to carry it all alone.",
    service: 'individual-therapy',
  },
  {
    slug: 'workplace-well-being',
    name: 'Workplace Well-Being',
    icon: 'briefcase',
    card: 'Burnout, work stress, boundaries and finding balance again.',
    keywords:
      'work workplace job burnout career office stress boss colleagues boundaries exhausted',
    lead: 'When work starts taking more from you than you have to give.',
    intro: [
      'Work can bring purpose, opportunities and a sense of achievement. But when responsibilities, expectations and constant demands begin to outweigh the time and energy you have to recover, work can gradually become emotionally exhausting.',
      "Sometimes, the exhaustion isn't visible to others. You keep showing up, getting things done and trying to manage everything, while quietly struggling to keep up. Your well-being matters just as much as your work.",
    ],
    signs: [
      'You feel mentally and emotionally exhausted even after getting enough rest.',
      'You find it difficult to switch off from work, even during evenings, weekends or time away.',
      'Tasks that once felt manageable now seem overwhelming or difficult to start.',
      'You notice irritability, frustration or reduced patience, at work and outside it.',
      'You feel increasingly disconnected, unmotivated or dissatisfied with your work.',
      'You struggle to set boundaries, say no or manage expectations without feeling guilty.',
      'Work stress is affecting your sleep, relationships, physical health or personal life.',
    ],
    understanding: [
      'Workplace well-being is not just about managing your workload or becoming more productive. It involves recognising your emotional needs, understanding the impact of your work environment and finding healthier ways to relate to your responsibilities.',
      'Workplace stress builds when demands and expectations feel greater than your time, energy or resources: deadlines, workload, organisational change, interpersonal difficulties, job insecurity and the pressure to consistently perform.',
      'When that stress is chronic and not successfully managed, it can become burnout: emotional or physical exhaustion, mental distance or negativity towards work, and reduced effectiveness. It often arrives gradually, through low motivation, poor concentration and a sense of going through the motions.',
    ],
    cards: [
      {
        title: 'Healthy boundaries',
        text: 'Communicate your needs, say no without guilt and protect time to recover.',
      },
      {
        title: 'Early signs of burnout',
        text: 'Recognise the warning signs before exhaustion takes hold.',
      },
      {
        title: 'Energy & routines',
        text: 'Rebuild rest, routines and the things that refill you beyond work.',
      },
      {
        title: 'Difficult conversations',
        text: 'Navigate workload, managers and colleagues with more confidence.',
      },
    ],
    helps: [
      'Identify workplace stressors and how they affect your well-being.',
      'Recognise patterns of overworking, perfectionism or difficulty setting boundaries.',
      'Explore feelings of frustration, inadequacy and pressure.',
      'Develop healthier ways of responding to work expectations.',
      'Build practical coping strategies for demanding periods.',
      'Reconnect with your priorities and sources of fulfilment beyond work.',
    ],
    note: 'Therapy is not about learning to tolerate endless pressure or an unhealthy workload. It is about understanding what is affecting your well-being and recognising what you can change.',
    closing:
      'Your worth is not measured by how much you accomplish. You deserve a life that has room for rest, relationships and interests beyond your professional responsibilities. Make room for yourself.',
    approaches: [],
    cardsTitle: 'What we often work on',
    helpIntro: 'Together, you can:',
    closingTitle: 'You are more than what you do.',
    service: 'individual-therapy',
  },
  {
    slug: 'self-esteem-growth',
    name: 'Self-Esteem & Growth',
    icon: 'sun',
    card: 'Learning to trust yourself, recognise your worth and grow with confidence.',
    keywords:
      'self-esteem confidence self worth growth identity comparison insecurity purpose direction',
    lead: 'Learning to trust yourself, recognise your worth and become comfortable with who you are.',
    intro: [
      'There may be times when you find yourself questioning your abilities, comparing your journey with others or feeling that you are somehow not enough. Often, these feelings are not visible to others.',
      'Understanding yourself better can be the beginning of building a more confident, meaningful and fulfilling relationship with yourself.',
    ],
    signs: [
      'You often feel you are not good enough, even when you have accomplished something meaningful.',
      'You compare your appearance, achievements or life choices with those of others.',
      'You struggle to express your opinions, communicate your needs or stand up for yourself.',
      'You worry about how others perceive you, or fear making mistakes and being judged.',
      'You find it difficult to acknowledge your strengths or accept compliments.',
      'You seek reassurance from others before feeling confident about your decisions.',
      'You feel uncertain about your identity, goals or the direction you want your life to take.',
    ],
    understanding: [
      'The way we see ourselves is shaped by our experiences, relationships, environment, beliefs and the messages we receive throughout life.',
      'Self-esteem is how we perceive and value ourselves. When it is affected, you may become overly critical of yourself, focus on perceived shortcomings or struggle to acknowledge your strengths.',
      'Confidence is not being free from fear. It is the willingness to engage with challenges even when you are not entirely sure of the outcome. Personal growth is the ongoing process of understanding your patterns, exploring your values and making choices that align with the life you want.',
      "Perhaps it's not about becoming someone else, but learning to see yourself differently.",
    ],
    helps: [
      'Recognise and challenge self-critical thoughts and limiting beliefs.',
      'Develop a more balanced understanding of your strengths and personal worth.',
      'Explore experiences that may have contributed to self-doubt or fear of judgement.',
      'Become more comfortable expressing your thoughts, needs and boundaries.',
      'Reduce the influence of comparison and external validation.',
      'Identify your values and goals, and explore ways to move towards them.',
    ],
    note: 'Therapy is not about becoming perfect or constantly feeling confident. It is about developing a stronger understanding of yourself and approaching life with greater self-trust and acceptance.',
    closing:
      'You are allowed to grow, change your perspective, discover new strengths and become more comfortable with who you are. Make space for your growth.',
    approaches: [],
    cards: [],
    cardsTitle: '',
    helpIntro:
      'Therapy offers a supportive space to explore how you see yourself and work towards a more fulfilling sense of self. Together, you can:',
    closingTitle: 'You deserve to see yourself differently.',
    service: 'individual-therapy',
  },
];

export const FAQS: Faq[] = [
  {
    q: 'Is online therapy as effective as meeting in person?',
    a: [
      'For most common concerns, including anxiety, stress, low mood and relationship difficulties, research shows that therapy by video is as effective as in-person sessions. Many people also find it easier to open up from a space where they already feel comfortable.',
    ],
  },
  {
    q: 'Can I meet my therapist in person?',
    a: [
      'Yes. Individual and couple sessions can be held in person at our Chennai practice as well as online. Choose the format when you book; the services and therapists that offer in-person sessions are shown there. The full address is shared with your booking confirmation.',
    ],
  },
  {
    q: 'Is what I share confidential?',
    a: [
      'Yes. What you share stays between you and your therapist. Notes are stored securely and never shared without your written consent.',
      'The only exceptions, as in all ethical practice, are if there is a serious risk of harm to you or someone else, or if disclosure is required by law. Your therapist will explain this in your first session.',
    ],
  },
  {
    q: 'What happens in the first session?',
    a: [
      'The first session is a chance to get to know each other. Your therapist will ask about what brings you here, your background and what you hope to change. You can ask anything about how therapy works. Together, you will shape some initial goals. There is no pressure to share more than you are comfortable with.',
    ],
  },
  {
    q: 'How many sessions will I need?',
    a: [
      'It depends on what you are working on. Some people find a few focused sessions helpful; others prefer longer-term support. Most people begin with weekly or fortnightly sessions, and you will review progress together regularly. You are always free to pause or stop.',
    ],
  },
  {
    q: 'What do I need for an online session?',
    a: [
      "A private, quiet space where you won't be overheard, a stable internet connection, and a phone, tablet or laptop with a camera. Headphones help with privacy. Your session link is shared with your booking confirmation.",
    ],
  },
  {
    q: 'How much does it cost, and how do I pay?',
    a: [
      'Individual Therapy is ₹2,000 for 60 minutes, Couple Therapy is ₹3,000 for 60 minutes, and Quick Clarity Connect is ₹1,500 for 30 minutes. Payment is made securely online when you book, and your appointment is confirmed once payment is complete.',
    ],
  },
  {
    q: 'Can I talk to someone before I book?',
    a: [
      'Yes. You can book a free 15-minute discovery call by video. It is a chance to ask questions, share a little about what brings you here and see whether we are the right fit, with no obligation to continue. There is one free call per person.',
    ],
  },
  {
    q: 'What if I cannot afford the full fee?',
    a: [
      'Please tell us. We keep a limited number of reduced-fee places for students, people between jobs, senior citizens and anyone going through financial difficulty. Mention it when you write to us or on your discovery call. The conversation is confidential, and asking will never affect the care you receive.',
    ],
  },
  {
    q: 'Can I reschedule or cancel?',
    a: [
      'You can reschedule free of charge by replying to your confirmation email at least 5 hours before your session. Later requests carry a rescheduling charge. Session fees are non-refundable. See the full booking policy for details.',
    ],
  },
  {
    q: 'Do you prescribe medication?',
    a: [
      'No. Our therapists provide psychological therapy and do not prescribe medication. If medication might help, we can guide you towards a psychiatrist and work alongside them with your consent.',
    ],
  },
  {
    q: 'Do I need to be in crisis to start therapy?',
    a: [
      "Not at all. Many people come to therapy because something feels off, they are going through a change, or they simply want to understand themselves better. You don't have to wait until things feel unbearable.",
    ],
  },
  {
    q: 'Do you work with children and teenagers?',
    a: [
      "Yes. Sessions are adapted to the young person's age, and parents or caregivers are usually involved, especially for younger children. For under-18s, we need a parent or guardian's consent before starting.",
    ],
  },
  {
    q: 'Is Room to Breathe an emergency service?',
    a: [
      'No. If you are in crisis or thinking about harming yourself, please call Tele-MANAS on 14416 (free, 24×7, government of India) or emergency services on 112, or go to your nearest hospital emergency department.',
    ],
  },
];

export const BOOKING_POLICY: PolicyItem[] = [
  {
    title: 'Appointment confirmation & payment',
    text: 'Appointments are confirmed only upon successful payment of the applicable session fee. Please ensure that the payment is completed to secure your preferred appointment slot.',
  },
  {
    title: 'Joining on time',
    text: 'Clients are requested to join their scheduled sessions on time. Your therapist will wait for up to 15 minutes from the scheduled start time. If you have not joined within this period, the session will be considered cancelled. Any request to reschedule under such circumstances will be subject to an additional charge. Late arrivals will not result in an extension of the scheduled session.',
  },
  {
    title: 'Rescheduling',
    text: 'To reschedule an appointment without an additional charge, please inform us by replying to your booking confirmation email at least 5 hours before the scheduled session. Requests received less than 5 hours before the appointment will be subject to an additional rescheduling charge. All rescheduling requests are subject to appointment availability.',
  },
  {
    title: 'Cancellations & refunds',
    text: 'All session fees are non-refundable. Once an appointment is confirmed, the session fee cannot be refunded in the event of cancellation by the client.',
  },
  {
    title: 'Reduced fees (concessions)',
    text: 'We keep a limited number of reduced-fee places for students, people between jobs, senior citizens and anyone facing financial difficulty. To ask for one, write to us or mention it on your free discovery call. Requests are confidential, are reviewed by the practice, and depend on the places available at the time. A reduced fee is agreed for a set number of sessions and can be reviewed together after that.',
  },
  {
    title: 'Therapist-initiated rescheduling or cancellation',
    text: 'In the event that your therapist needs to reschedule or cancel an appointment due to unforeseen circumstances, you will be informed at the earliest. An alternative appointment will be arranged at no additional charge.',
  },
  {
    title: 'Confidentiality & privacy',
    text: 'Clients are encouraged to participate in sessions from a private and comfortable space to maintain confidentiality. Audio or video recording of sessions by either party is not permitted without prior mutual consent.',
  },
];

// Shown on /consent and agreed to when booking. Bump the version when the wording changes,
// so each booking records which text the client agreed to.
// TODO: have this reviewed by the lead therapist and a legal adviser (REQUIREMENTS.md §9)
export const CONSENT_VERSION = '2026-12';
export const CONSENT: PolicyItem[] = [
  {
    title: 'What therapy involves',
    text: 'Therapy is a collaborative process. Your therapist will listen, ask questions and suggest ways of working, but you decide what to share and set the pace. Therapy can bring up difficult feelings before it helps, and no particular outcome can be guaranteed.',
  },
  {
    title: 'Confidentiality and its limits',
    text: 'What you share stays between you and your therapist. It is not shared without your written consent, except where there is a serious risk of harm to you or someone else, where a child or vulnerable adult may be at risk, or where the law requires it. Where possible, your therapist will talk with you first.',
  },
  {
    title: 'Online sessions',
    text: 'Video sessions use a secure link. Please join from a private place where you will not be overheard, on a stable connection. If the call drops, your therapist will try to reconnect or call you on the number you gave. Sessions are never recorded by either side without both agreeing first.',
  },
  {
    title: 'In-person sessions',
    text: 'In-person sessions are held at our Chennai practice. Please arrive a few minutes early. The same confidentiality applies.',
  },
  {
    title: 'Children and teenagers',
    text: "For clients under 18, a parent or legal guardian gives consent and is told about anything that affects the young person's safety. Day-to-day content of sessions stays between the young person and the therapist, so they can speak freely.",
  },
  {
    title: 'Emergency contact',
    text: 'We ask for someone we may contact only if we are seriously worried about your immediate safety. We will not contact them for any other reason.',
  },
  {
    title: 'Not an emergency service',
    text: 'Room to Breathe cannot respond to emergencies between sessions. If you are in crisis, call Tele-MANAS on 14416 (free, 24x7) or 112, or go to your nearest hospital.',
  },
  {
    title: 'Your records and your rights',
    text: 'We keep only what we need to arrange and provide your sessions, store it securely and use it for nothing else. You can ask to see, correct or delete your personal data, or withdraw this consent, at any time by writing to us.',
  },
];
