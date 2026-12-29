# Chapter 4: Public website (manual)

Phase B: Website and accounts. [All chapters](../README.md) · [The same tests, automated](../automated/04-public-website.md)

Marks: ☐ not run · ✅ passed · ❌ failed (add the fault number, for example `❌ F-012`) · ⏸ cannot be run now.
**Hand** in the last column: only a person can judge this one. Do these first when time is short.

## 4.1 Home page: opening and hero

Signed in as: visitor. Start at: /

| Mark | Test  | Do this                                                  | You should see                                                                 |          |
| :--: | ----- | -------------------------------------------------------- | ------------------------------------------------------------------------------ | -------- |
|  ☐   | 4.1.1 | Open the home page for the first time on a laptop        | The logo intro plays once, smoothly, and ends in the hero without a jump       | **Hand** |
|  ☐   | 4.1.2 | Compare each stage of the scroll with the saved pictures | It looks as before                                                             |          |
|  ☐   | 4.1.3 | Scroll slowly from top to bottom, then back up           | Every scene follows the scroll in both directions; nothing is skipped or stuck | **Hand** |
|  ☐   | 4.1.4 | Scroll very fast to the bottom, and drag the scrollbar   | The page catches up; no blank scenes                                           | **Hand** |
|  ☐   | 4.1.5 | Read all the text on the way                             | Readable at every moment it is meant to be read; no spelling mistakes          | **Hand** |
|  ☐   | 4.1.6 | Reload halfway down the page                             | The page opens in a sensible place, complete                                   |          |
|  ☐   | 4.1.7 | Open it with Reduce Motion on                            | All content can be reached without the large movements                         |          |

## 4.2 Home page: videos, services, clients

Signed in as: visitor. Start at: /

| Mark | Test  | Do this                                                              | You should see                                                     |          |
| :--: | ----- | -------------------------------------------------------------------- | ------------------------------------------------------------------ | -------- |
|  ☐   | 4.2.1 | Watch the ring of videos turn                                        | Each video plays without sound; captions belong to the right video | **Hand** |
|  ☐   | 4.2.2 | Watch the swarm of tiles                                             | Tiles fly in, play and change without flicker                      | **Hand** |
|  ☐   | 4.2.3 | Press each of the six service buttons                                | The matching services or videos are shown                          |          |
|  ☐   | 4.2.4 | Compare the service names and icons with Categories in the CMS       | The same names, icons and order                                    |          |
|  ☐   | 4.2.5 | Read the Clients Success cards                                       | They match Testimonials in the CMS; long quotes fit                |          |
|  ☐   | 4.2.6 | Switch off a testimonial or a video in the CMS, reload the home page | It is gone from the home page                                      |          |
|  ☐   | 4.2.7 | Leave the home page open for ten minutes                             | Still smooth; the computer does not get hot or loud                | **Hand** |

## 4.3 Home page: Grow your business

Signed in as: visitor. Start at: /

| Mark | Test  | Do this                                          | You should see                                                                         |          |
| :--: | ----- | ------------------------------------------------ | -------------------------------------------------------------------------------------- | -------- |
|  ☐   | 4.3.1 | Press GROW YOUR BUSINESS                         | The button grows over the whole screen, then the services page opens                   |          |
|  ☐   | 4.3.2 | On the services page, press a category           | Its sub services open; the address is /services/ and the category name; Back closes it |          |
|  ☐   | 4.3.3 | Open /services/company and /services/individual  | Both lead to /services                                                                 |          |
|  ☐   | 4.3.4 | Press a service button on the film reel          | The services page opens with that service open                                         |          |
|  ☐   | 4.3.5 | Open a sub service                               | Basic, Advanced and Premium each show one price; Custom has none                       |          |
|  ☐   | 4.3.6 | Go through it on a phone with your thumb         | Every choice is easy to press; nothing hides behind the browser's bars                 | **Hand** |
|  ☐   | 4.3.7 | Drag and press the liquid button again and again | It stretches and returns; it never stays deformed                                      | **Hand** |

## 4.4 Home page on phones

Signed in as: visitor. Start at: /

| Mark | Test  | Do this                                                        | You should see                                            |          |
| :--: | ----- | -------------------------------------------------------------- | --------------------------------------------------------- | -------- |
|  ☐   | 4.4.1 | Open it on a recent iPhone in Safari                           | All scenes show; scrolling is smooth; no reload by itself | **Hand** |
|  ☐   | 4.4.2 | Open it on a mid-range Android phone in Chrome                 | The same                                                  | **Hand** |
|  ☐   | 4.4.3 | Open it on an old or slow phone                                | It may be simpler, but it is complete and usable          | **Hand** |
|  ☐   | 4.4.4 | Turn the phone during a scene                                  | The scene fits again                                      | **Hand** |
|  ☐   | 4.4.5 | Open it in the browser inside Facebook, Instagram and WhatsApp | It opens and START NOW works                              | **Hand** |
|  ☐   | 4.4.6 | Open it with the phone's battery saver on                      | Videos may stand still, but nothing is broken             | **Hand** |

## 4.5 Search engines and sharing

Signed in as: visitor. Start at: /

| Mark | Test  | Do this                                     | You should see                                   |          |
| :--: | ----- | ------------------------------------------- | ------------------------------------------------ | -------- |
|  ☐   | 4.5.1 | Look at the page source and the browser tab | A title, a description and a sharing picture     |          |
|  ☐   | 4.5.2 | Share the address in WhatsApp and Facebook  | The right picture, title and text appear         | **Hand** |
|  ☐   | 4.5.3 | Open /sitemap.xml and /robots.txt           | Both open; the addresses in the sitemap work     |          |
|  ☐   | 4.5.4 | Open the home page with JavaScript off      | A message or the basic content, not a white page |          |

## 4.6 Old public pages

Signed in as: visitor. Start at: /old-web

| Mark | Test   | Do this                                                        | You should see                                                                   |     |
| :--: | ------ | -------------------------------------------------------------- | -------------------------------------------------------------------------------- | --- |
|  ☐   | 4.6.1  | Open each page under /old-web                                  | Each opens without an error (these pages get no design work)                     |     |
|  ☐   | 4.6.2  | Open the old addresses (/contact, /faq, /portfolio and others) | Each leads to its page under /old-web                                            |     |
|  ☐   | 4.6.3  | Send the contact form with good values                         | A thank-you message                                                              |     |
|  ☐   | 4.6.4  | Send it empty and with a wrong email address                   | Messages at the fields; nothing typed is lost                                    |     |
|  ☐   | 4.6.5  | Filter and search the portfolio, open an item                  | The right items; pictures and videos open                                        |     |
|  ☐   | 4.6.6  | Open a service page and a Hire Us package                      | Prices and packages match the CMS; the order button leads to checkout or sign-in |     |
|  ☐   | 4.6.7  | Apply for a job with a PDF file                                | A confirmation; the application is in the CMS                                    |     |
|  ☐   | 4.6.8  | Read a blog post, filter the list by category                  | Text and pictures show; the filter works                                         |     |
|  ☐   | 4.6.9  | Subscribe to the newsletter                                    | "Check your inbox"; the link in the email confirms                               |     |
|  ☐   | 4.6.10 | Open the unsubscribe link                                      | A clear confirmation                                                             |     |

## 4.7 Assistant chat for visitors

Signed in as: visitor. Start at: /old-web

| Mark | Test  | Do this                                                       | You should see                                             |          |
| :--: | ----- | ------------------------------------------------------------- | ---------------------------------------------------------- | -------- |
|  ☐   | 4.7.1 | Open the chat with its button, close it with Escape           | It opens beside the button; focus returns                  |          |
|  ☐   | 4.7.2 | Press a suggested question                                    | It is asked and answered                                   |          |
|  ☐   | 4.7.3 | Ask your own question in English and in Bangla                | A sensible answer in the same language; no invented prices | **Hand** |
|  ☐   | 4.7.4 | Send a very long text, an empty text and ten messages quickly | Handled calmly; a clear message when it is too much        |          |
|  ☐   | 4.7.5 | Reload and open the chat again                                | The conversation is still there                            |          |
|  ☐   | 4.7.6 | Use it on a phone with the keyboard open                      | The newest message and the field stay visible              | **Hand** |
