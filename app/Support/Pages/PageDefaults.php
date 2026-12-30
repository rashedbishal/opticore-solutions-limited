<?php

namespace App\Support\Pages;

/**
 * What the About Us, Privacy Policy and Terms & Conditions pages say until someone edits them in the CMS.
 * It is the text the pages had before they became editable, so nothing changes until the first save.
 */
class PageDefaults
{
    public const KEYS = ['about', 'privacy', 'terms'];

    /**
     * @return array<string, mixed>
     */
    public static function for(string $key): array
    {
        return match ($key) {
            'about' => self::about(),
            'privacy' => ['sections' => self::privacy()],
            default => ['sections' => self::terms()],
        };
    }

    /**
     * @return array<string, mixed>
     */
    private static function about(): array
    {
        return [
            'kicker' => 'Who we are',
            'heading' => 'A creative and digital studio that helps businesses look sharper, speak clearer and keep growing.',
            'md' => [
                'kicker' => 'A message from our Managing Director',
                'heading' => 'Vision for excellence, commitment to growth',
                'quote' => 'Success in today’s world is shaped not only by products and services but by how effectively businesses communicate, connect, and create meaningful experiences.',
                'paragraphs' => [
                    'At Opticore Solutions Ltd., our vision is to bridge creativity, technology, and strategic thinking to help organizations grow with confidence in an increasingly competitive marketplace.',
                    'Our commitment remains clear: deliver quality, embrace innovation, and create measurable value for every client we serve.',
                ],
                'name' => 'Md. Asaduzzaman',
                'title' => 'Managing Director, Opticore Solutions Ltd.',
                // null: the picture built into the site is shown
                'image' => null,
            ],
            'team' => array_map(fn (int $number): array => ['name' => "Team member {$number}", 'role' => 'Role to be added', 'photo' => null], range(1, 15)),
        ];
    }

    /**
     * @return array<int, array{id: string, title: string, body: array<int, string>}>
     */
    private static function privacy(): array
    {
        return [
            [
                'id' => 'overview',
                'title' => 'Overview',
                'body' => [
                    'Opticore Solutions Limited collects only the information needed to respond to inquiries, manage projects, provide services, and improve client communication.',
                    'We treat all submitted business information, creative materials, and contact details with discretion and do not sell personal data to third parties.',
                ],
            ],
            [
                'id' => 'information-we-collect',
                'title' => 'Information We Collect',
                'body' => [
                    'Contact details such as name, email, phone number, company name, and project information submitted through our forms.',
                    'Communication records related to inquiries, proposals, project updates, and service delivery.',
                    'Basic website usage data collected through standard analytics or server logs to understand performance and user behavior.',
                ],
            ],
            [
                'id' => 'how-we-use-information',
                'title' => 'How We Use Information',
                'body' => [
                    'To respond to inquiries, evaluate applications, and manage active client projects.',
                    'To improve our website experience, refine service delivery, and maintain secure communication across our systems.',
                    'To share proposals, updates, deliverables, invoices, or relevant service information when needed.',
                ],
            ],
            [
                'id' => 'data-protection',
                'title' => 'Data Protection',
                'body' => [
                    'We use reasonable administrative and technical safeguards to protect submitted information from unauthorized access, misuse, or disclosure.',
                    'Access to project and client information is limited to team members or service providers who need that information to perform their role.',
                ],
            ],
            [
                'id' => 'your-rights',
                'title' => 'Your Rights',
                'body' => [
                    'You may request access to, correction of, or deletion of the personal information you have provided to us, subject to legal or operational requirements.',
                    'If you would like to update or remove your information, contact us directly and we will respond within a reasonable timeframe.',
                ],
            ],
            [
                'id' => 'social-login-data-deletion',
                'title' => 'Social Login & Data Deletion',
                'body' => [
                    'Our platform supports sign-in via third-party providers such as Google and Facebook. When you use these services to log in, we receive basic profile information including your name, email address, and profile picture.',
                    'We do not store any additional Facebook data beyond what is required to authenticate and maintain your account on our platform.',
                    'If you wish to have your account and all associated data permanently deleted, you may send a deletion request to info@opticoresolutions.com with the subject line "Data Deletion Request". We will process your request and confirm deletion within 30 days.',
                    'You may also remove our app\'s access to your Facebook account at any time by visiting Facebook\'s App Settings at facebook.com/settings?tab=applications and revoking access for Opticore Solutions. Your data will be deleted from our system upon request.',
                ],
            ],
        ];
    }

    /**
     * @return array<int, array{id: string, title: string, body: array<int, string>}>
     */
    private static function terms(): array
    {
        return [
            [
                'id' => 'engagement',
                'title' => 'Engagement',
                'body' => [
                    'Projects begin after scope, deliverables, pricing, and timelines have been agreed in writing between Opticore Solutions Limited and the client.',
                    'Any work outside the approved scope may require a revised estimate, updated timeline, or separate agreement.',
                ],
            ],
            [
                'id' => 'payments',
                'title' => 'Payments',
                'body' => [
                    'Payment terms are defined at the start of each engagement. Work may be scheduled based on deposit receipt, milestone approvals, or agreed billing stages.',
                    'Late payments may pause ongoing work, delay delivery, or affect reserved production timelines until the account is brought current.',
                ],
            ],
            [
                'id' => 'revisions',
                'title' => 'Revisions',
                'body' => [
                    'Revision rounds are based on the approved proposal or engagement terms. Additional revision cycles may be billed separately when they exceed the agreed scope.',
                    'Clear consolidated feedback helps maintain timeline efficiency and improves the quality of final output.',
                ],
            ],
            [
                'id' => 'delivery-and-ownership',
                'title' => 'Delivery & Ownership',
                'body' => [
                    'Final deliverables are provided after outstanding balances have been settled unless a written agreement states otherwise.',
                    'Ownership and usage rights for final approved assets are transferred according to the agreement, while Opticore retains rights to unused concepts, working files, and process materials unless expressly assigned.',
                ],
            ],
            [
                'id' => 'liability',
                'title' => 'Liability',
                'body' => [
                    'Opticore Solutions Limited is not liable for indirect, incidental, or consequential losses arising from the use of delivered assets, campaign performance fluctuations, or delays caused by missing client input.',
                    'Clients are responsible for reviewing and approving final materials before publication, launch, or distribution.',
                ],
            ],
        ];
    }
}
