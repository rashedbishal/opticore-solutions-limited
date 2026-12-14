// All page text in one place. EVERYTHING HERE IS A PLACEHOLDER (decisions D24, D25, D32): replace with Opticore's
// real copy. Structure follows the reference; the wording is our own.
export const siteCopy = {
    brandName: 'Opticore Solutions',
    currently: 'Design & Engineering Studio',
    basedIn: 'Dhaka, Bangladesh',
    clockTimeZone: 'Asia/Dhaka',
    lead: 'Brand identities, websites and digital products for founders and growing companies, designed and built by Opticore Solutions. Scroll to fly through the work.',
    explore: 'Explore the work',
    backHome: 'Back to home',

    contactEmail: 'hello@example.com', // placeholder address: the brief form's mailto fallback and the "write to" note

    // "Elsewhere": shown in About and at the bottom right while About/Contact is open (placeholder URLs)
    social: [
        { label: 'X', href: '#' },
        { label: 'Dribbble', href: '#' },
        { label: 'LinkedIn', href: '#' },
    ],

    cta: {
        kicker: 'Have something in mind?',
        title: "Let's make the next one yours.",
        button: 'Start a project',
    },

    selected: {
        src: 'Selected work',
        title: 'Case studies to start with.',
        body: 'Placeholder text: complete projects where brand and website were made together. Choose one and the flight takes you there.',
        footBefore: 'Or',
        footLink: 'fly through all the work',
        footAfter: (works) => `, ${works} pieces in the order they were made.`,
    },

    about: {
        src: 'About',
        title: 'Placeholder: a studio for founders building something new.',
        body: [
            'Placeholder text about Opticore Solutions: who we are, how we started and what we make today.',
            'Placeholder text about the kinds of companies we usually work with and when they come to us.',
        ],
        labels: {
            clients: 'Selected clients',
            count: 'On this page',
            elsewhere: 'Elsewhere',
            contact: 'Contact',
        },
        count: (images, projects) =>
            `${images} images from ${projects} projects`,
        contactButton: 'Send us a message',
    },

    contact: {
        src: 'Start a project',
        title: "Tell us what you're building.",
        sub: 'Placeholder text: a few lines are enough, and we reply quickly.',
        fields: {
            name: 'Name',
            email: 'Email',
            company: 'Company or website',
            need: 'What do you need?',
            budget: 'Budget',
            message: 'About the project',
        },
        messagePlaceholder: 'What the company does, what you need and when.',
        needs: [
            'Brand identity',
            'Website',
            'Product design',
            'Pitch deck',
            'Something else',
        ],
        budgets: [
            'Under $10k',
            '$10k to $25k',
            '$25k to $50k',
            '$50k+',
            'Not sure yet',
        ], // placeholder ranges and currency
        send: 'Send the brief',
        noteBefore: 'Or write to',
        error: 'Please add your name, a valid email and a few lines about the project.',
        doneTitle: 'Thank you',
        doneSent: "Your brief is on its way. Placeholder: we'll reply soon.",
        doneMailto:
            'Your email app should open with the brief filled in; just press send.',
        back: 'Back to the work',
    },
};
