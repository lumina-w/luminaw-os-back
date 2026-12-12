import type { legal as es, LegalDoc } from '@/i18n/messages/es/legal';

const privacy: LegalDoc = {
  title: { before: '', em: 'Privacy', after: ' policy.' },
  metaTitle: 'Privacy policy',
  metaDescription:
    'What data the Lúmina W blog keeps, what it uses it for, and how you can exercise your rights.',
  intro:
    'This policy explains what personal data the {brand} blog (blog.luminaw.co) processes, what it uses it for, and how you can exercise your rights. It is governed by Colombian Law 1581 of 2012 (Ley 1581 de 2012, the Colombian personal data protection law) and its implementing decrees.',
  sections: [
    {
      id: 'responsable',
      h: 'Who is responsible',
      blocks: [
        {
          p: '{brand}, based in {location}. You can write to us at [{email}](mailto:{email}) or through [WhatsApp]({whatsapp}).',
        },
      ],
    },
    {
      id: 'datos',
      h: 'What data we process and why',
      blocks: [
        {
          ul: [
            '**Your account:** name, username and email. If you use a password, we store only a hash (bcrypt), never the password itself. Optionally, photo, role, bio and links. We use them to create and maintain your account, let you sign in and show your profile.',
            '**If you sign in with Google, GitHub or LinkedIn:** we receive your name, your email (already verified by the provider) and your photo. We do not post anything on those services.',
            '**What you publish:** posts, comments, likes, saved posts and who you follow. Published posts and comments are public and are shown with your name and username. Drafts and saved posts are not.',
            '**Images you upload:** covers, profile photos and images inside your posts.',
            '**Newsletter:** the email you leave in the form, so we can send you new posts. You can unsubscribe from the link in each email.',
            '**Service emails:** account verification, password reset and notices about replies, followers and saves.',
            '**Technical data:** your IP address, which we use temporarily to limit how often actions can be performed (sign-up, sign-in, comments) and to curb abuse.',
          ],
        },
      ],
    },
    {
      id: 'cookies',
      h: 'Cookies',
      blocks: [
        {
          p: 'We use the cookies needed for your session to work and to protect sign-in. We do not use advertising cookies. The blog may measure visits with Vercel Web Analytics, which does not use cookies and does not identify you.',
        },
        {
          p: 'If you accept analytics cookies, we also use Google Analytics to understand what gets read, where visits come from and how many go from the blog to our products. Google Analytics only loads if you accept: with "Essential only" nothing is loaded. Your choice is saved in your browser and you can change it at any time with the "Cookies" link in the footer.',
        },
      ],
    },
    {
      id: 'proveedores',
      h: 'Who we share data with',
      blocks: [
        {
          p: 'We do not sell your data. We use providers that process it on our behalf so the blog works:',
        },
        {
          ul: [
            '**Vercel:** site hosting.',
            '**Supabase:** database and image storage.',
            '**Brevo:** sending emails and the newsletter.',
            '**Google (Google Analytics):** measuring visits and clicks to our products, only if you accept analytics cookies.',
            '**Anthropic:** automatic translation of published posts. It receives only the text of the post, not your account data.',
            '**Google, GitHub and LinkedIn:** only if you choose to sign in with them.',
            '**Fontshare:** typefaces; its server receives your IP when they load.',
          ],
        },
        {
          p: 'Some of these providers process data outside Colombia. By creating your account or subscribing you authorize that transfer.',
        },
      ],
    },
    {
      id: 'derechos',
      h: 'Your rights',
      blocks: [
        { p: 'As the data subject you can, at any time:' },
        {
          ul: [
            'Know, update and correct your data.',
            'Request proof of the authorization you gave us.',
            'Learn how we use your data.',
            'Revoke the authorization and ask us to delete your data.',
            'File complaints with the Superintendencia de Industria y Comercio (SIC, the Colombian data protection authority) if you believe we breached the law.',
          ],
        },
        {
          p: 'Edit your profile and password from [your account](/me). For anything else, write to us at [{email}](mailto:{email}) from your account email. We answer inquiries within 10 business days at most and claims within 15 business days at most.',
        },
      ],
    },
    {
      id: 'conservacion',
      h: 'How long we keep it',
      blocks: [
        {
          p: 'While you have an account or are subscribed. If you ask us to delete it, we delete your account and everything in it: posts, comments, likes, saved posts and images. Our providers’ backups may keep that data for a limited time.',
        },
      ],
    },
    {
      id: 'seguridad',
      h: 'Security',
      blocks: [
        {
          p: 'We store passwords as hashes, limit sign-in attempts, lock the account after several failed attempts and close your open sessions when you change or reset your password. No system is infallible; if you find a security problem, write to us.',
        },
      ],
    },
    {
      id: 'menores',
      h: 'Minors',
      blocks: [
        {
          p: 'The blog is not aimed at minors. If you believe a minor created an account, write to us and we will delete it.',
        },
      ],
    },
    {
      id: 'cambios',
      h: 'Changes',
      blocks: [
        {
          p: 'If this policy changes, we will publish the new version here with its update date. The blog’s terms of use are at [Terms and conditions](/terms).',
        },
      ],
    },
  ],
};

const terms: LegalDoc = {
  title: { before: 'Terms and ', em: 'conditions', after: '.' },
  metaTitle: 'Terms and conditions',
  metaDescription:
    'Rules for using the Lúmina W blog: accounts, publishing posts, comments and moderation.',
  intro:
    'These terms govern the use of the {brand} blog (blog.luminaw.co). By creating an account or using the blog you accept these rules and the [Privacy policy](/privacy).',
  sections: [
    {
      id: 'cuentas',
      h: 'Your account',
      blocks: [
        {
          ul: [
            'Provide truthful information and keep your email up to date.',
            'Look after your password. Whatever is done with your account is treated as done by you, unless you tell us about unauthorized access.',
            'You can ask us to delete your account whenever you want by writing to {email}.',
          ],
        },
      ],
    },
    {
      id: 'posts',
      h: 'Publishing posts',
      blocks: [
        {
          p: 'Any account can write posts, but none is published without the administration’s approval. They may approve it, return it with a note so you can adjust it, or not publish it. If you edit a post that is already published, it goes back to review and is taken offline until it is approved again. When a post is published, it is automatically translated into the blog’s other language (Spanish or English) and that version is published with it.',
        },
      ],
    },
    {
      id: 'comentarios',
      h: 'Comments',
      blocks: [
        {
          p: 'Comments go through an automatic review: those containing certain terms or too many links are held until the administration approves or rejects them. The administration can delete any comment.',
        },
      ],
    },
    {
      id: 'contenido',
      h: 'Your content',
      blocks: [
        {
          p: 'What you write remains yours. By publishing it you give us a free, non-exclusive license to display it on the blog, in its RSS feed and in previews when it is shared, for as long as it is published. You declare that you are the author or have permission to publish it and that it does not infringe anyone’s rights.',
        },
      ],
    },
    {
      id: 'reglas',
      h: 'Rules of use',
      blocks: [
        { p: 'Do not publish or do the following:' },
        {
          ul: [
            'Illegal, deceptive, discriminatory, harassing or sexually explicit content.',
            'Spam, unauthorized advertising or links with deceptive purposes.',
            'Other people’s private data or impersonation.',
            'Instructions or material for attacking other people’s systems without authorization. Security content for educational and defensive purposes is welcome.',
            'Attempts to compromise the site, get around usage limits or extract data abusively.',
          ],
        },
      ],
    },
    {
      id: 'suspension',
      h: 'Suspension and deletion',
      blocks: [
        {
          p: 'We may remove content, and suspend or delete accounts that breach these terms. A suspended account cannot sign in or act on the blog. Deleting an account also deletes its content.',
        },
      ],
    },
    {
      id: 'propiedad',
      h: 'Ownership of the site',
      blocks: [
        {
          p: 'The {brand} brand, the design and the code of the site belong to {brand}. Posts and comments belong to their authors.',
        },
      ],
    },
    {
      id: 'garantias',
      h: 'No warranties',
      blocks: [
        {
          p: 'The blog is provided as is. Technical content is informational and does not replace professional advice. To the extent the law allows, {brand} is not liable for damages arising from the use of the blog or from links to third-party sites.',
        },
      ],
    },
    {
      id: 'cambios',
      h: 'Changes',
      blocks: [{ p: 'If these terms change, we will publish the new version here with its update date.' }],
    },
    {
      id: 'ley',
      h: 'Governing law',
      blocks: [
        {
          p: 'These terms are governed by the laws of the Republic of Colombia. Any dispute is submitted to the competent judges of {city}.',
        },
      ],
    },
    {
      id: 'contacto',
      h: 'Contact',
      blocks: [{ p: '[{email}](mailto:{email}) · [WhatsApp]({whatsapp}) · {location}.' }],
    },
  ],
};

export const legal: typeof es = {
  kicker: 'Legal',
  updatedLabel: 'Last updated',
  updated: 'October 1, 2026',
  privacy,
  terms,
};
