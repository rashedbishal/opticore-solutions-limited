# Chapter 4: Public website (automated)

Phase B: Website and accounts. [All chapters](../README.md) · [The same tests, manual](../manual/04-public-website.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 4.1 Home page: opening and hero

Signed in as: visitor. Start at: /. Playwright file: `e2e/frontend/04-home.spec.ts`

| Mark | Test  | Steps                                                    | Must be true                                                                                                            | Tool       |
| :--: | ----- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------- |
|  ◐   | 4.1.2 | Compare each stage of the scroll with the saved pictures | No screenshot reference set exists for automated comparison yet                                                         | Playwright |
|  ◐   | 4.1.6 | Reload halfway down the page                             | The page reinitializes and START NOW remains usable; restored scroll position still needs a manual check                | Playwright |
|  ◐   | 4.1.7 | Open it with Reduce Motion on                            | Reduced-motion preference is honored and START NOW remains usable; full content reachability still needs a manual check | Playwright |

## 4.2 Home page: videos, services, clients

Signed in as: visitor. Start at: /. Playwright file: `e2e/frontend/04-home.spec.ts`

| Mark | Test  | Steps                                                                | Must be true                                                                                                                                            | Tool       |
| :--: | ----- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
|  ◐   | 4.2.3 | Press each of the six service buttons                                | Each emits its service-selection event; matching videos still need checking                                                                             | Playwright |
|  ✅  | 4.2.4 | Compare the service names and icons with Categories in the CMS       | The same names, SVG icons and order                                                                                                                     | Playwright |
|  ◐   | 4.2.5 | Read the Clients Success cards                                       | Their accessible text matches active Testimonials; visual fit of long quotes still needs checking                                                       | Playwright |
|  ◐   | 4.2.6 | Switch off a testimonial or a video in the CMS, reload the home page | The spec creates and disables a CMS testimonial, but the live home payload does not include it; visibility after reload cannot pass until that is fixed | Playwright |

## 4.3 Home page: START NOW

Signed in as: visitor. Start at: /. Playwright file: `e2e/frontend/04-home.spec.ts`

| Mark | Test  | Steps                                                | Must be true                                                                                                                                                         | Tool       |
| :--: | ----- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
|  ◐   | 4.3.1 | Press START NOW                                      | The labelled dialog opens and makes the page inert; visual readability still needs checking                                                                          | Playwright |
|  ◐   | 4.3.2 | Choose a service, press Continue                     | The regression spec checks the service option and Continue event; the current dialog does not expose its options, and the next step/back behavior is not implemented | Playwright |
|  ◐   | 4.3.3 | Choose Company, then Individual                      | Each opens the services page                                                                                                                                         | Playwright |
|  ◐   | 4.3.4 | Press Skip and continue                              | The event announces that no service was selected; the next destination is not implemented yet                                                                        | Playwright |
|  ◐   | 4.3.5 | Close the window with Escape and by pressing outside | It closes and releases the page; scroll recovery still needs checking                                                                                                | Playwright |

## 4.5 Search engines and sharing

Signed in as: visitor. Start at: /. Playwright file: `e2e/frontend/04-seo.spec.ts`

|   Mark   | Test  | Steps                                       | Must be true                                     | Tool       |
| :------: | ----- | ------------------------------------------- | ------------------------------------------------ | ---------- |
| ❌ F-028 | 4.5.1 | Look at the page source and the browser tab | A title, a description and a sharing picture     | Playwright |
|    ✅    | 4.5.3 | Open /sitemap.xml and /robots.txt           | Both open; the addresses in the sitemap work     | Playwright |
| ❌ F-029 | 4.5.4 | Open the home page with JavaScript off      | A message or the basic content, not a white page | Playwright |

## 4.6 Old public pages

Signed in as: visitor. Start at: /old-web. Playwright file: `e2e/frontend/04-old-web.spec.ts`

| Mark | Test   | Steps                                                          | Must be true                                                                                                                                               | Tool       |
| :--: | ------ | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
|  ✅  | 4.6.1  | Open each page under /old-web                                  | All listed static pages and selected dynamic pages open without HTTP errors                                                                                | Playwright |
|  ✅  | 4.6.2  | Open the old addresses (/contact, /faq, /portfolio and others) | Legacy redirects, typo corrections and query-string retention lead to the expected /old-web addresses                                                      | Playwright |
|  ✅  | 4.6.3  | Send the contact form with good values                         | The mocked submission shows a thank-you message without sending a real message                                                                             | Playwright |
|  ✅  | 4.6.4  | Send it empty and with a wrong email address                   | Field errors appear, entered text remains, and no request is sent                                                                                          | Playwright |
|  ✅  | 4.6.5  | Filter and search the portfolio, open an item                  | A category filter works, the item is searchable, and its preview opens                                                                                     | Playwright |
|  ◐   | 4.6.6  | Open a service page and a Hire Us package                      | Both pages open, the displayed package price is present, and Hire Now sends a visitor to sign-in; matching every price to the CMS still needs verification | Playwright |
|  ◐   | 4.6.7  | Apply for a job with a PDF file                                | The PDF is selected and the mocked submission shows a confirmation; the application record in the CMS still needs verification                             | Playwright |
|  ✅  | 4.6.8  | Read a blog post, filter the list by category                  | The category filter narrows the posts and the selected post opens with its title and image                                                                 | Playwright |
|  ◐   | 4.6.9  | Subscribe to the newsletter                                    | The mocked request shows "Check your inbox"; delivery and the email link need a real mailbox                                                               | Playwright |
|  ◐   | 4.6.10 | Open the unsubscribe link                                      | A valid signed link currently redirects to the standalone home page without showing the unsubscribe confirmation                                           | Playwright |

## 4.7 Assistant chat for visitors

Signed in as: visitor. Start at: /old-web. Playwright file: `e2e/frontend/04-chat-widget.spec.ts`

|   Mark   | Test  | Steps                                                         | Must be true                                                                                                     | Tool       |
| :------: | ----- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------- |
|    ✅    | 4.7.1 | Open the chat with its button, close it with Escape           | It opens above the button, closes, and returns focus to the trigger                                              | Playwright |
|    ✅    | 4.7.2 | Press a suggested question                                    | It is asked and answered                                                                                         | Playwright |
|    ◐     | 4.7.4 | Send a very long text, an empty text and ten messages quickly | Empty input is ignored and long/repeated messages receive replies; server overload behavior still needs coverage | Playwright |
| ❌ F-030 | 4.7.5 | Reload and open the chat again                                | The conversation is still there                                                                                  | Playwright |

## Left to manual testing

| Test  | What                                                           | Why a script cannot do it |
| ----- | -------------------------------------------------------------- | ------------------------- |
| 4.1.1 | Open the home page for the first time on a laptop              | Judging movement          |
| 4.1.3 | Scroll slowly from top to bottom, then back up                 | Judging movement          |
| 4.1.4 | Scroll very fast to the bottom, and drag the scrollbar         | Judging movement          |
| 4.1.5 | Read all the text on the way                                   | Reading                   |
| 4.2.1 | Watch the ring of videos turn                                  | Judging playback          |
| 4.2.2 | Watch the swarm of tiles                                       | Judging playback          |
| 4.2.7 | Leave the home page open for ten minutes                       | Needs a real computer     |
| 4.3.6 | Go through it on a phone with your thumb                       | Real phone                |
| 4.3.7 | Drag and press the liquid button again and again               | Judging movement          |
| 4.4.1 | Open it on a recent iPhone in Safari                           | Real iPhone               |
| 4.4.2 | Open it on a mid-range Android phone in Chrome                 | Real Android              |
| 4.4.3 | Open it on an old or slow phone                                | Old phone                 |
| 4.4.4 | Turn the phone during a scene                                  | Real phone                |
| 4.4.5 | Open it in the browser inside Facebook, Instagram and WhatsApp | Apps' own browsers        |
| 4.4.6 | Open it with the phone's battery saver on                      | Phone setting             |
| 4.5.2 | Share the address in WhatsApp and Facebook                     | Other companies' apps     |
| 4.7.3 | Ask your own question in English and in Bangla                 | Judging the answer        |
| 4.7.6 | Use it on a phone with the keyboard open                       | Phone keyboard            |
