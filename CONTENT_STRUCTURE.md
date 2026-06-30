# Bud Rich Radio Content Structure

## Source Content Provided

- Site navigation and tagline from the existing Bud Rich Radio website.
- About page copy explaining the Bud Rich Radio mission, audience, and "No mids. No myths." positioning.
- Contributor bio content for Tony Beirman, also known as "Templeball Tony."
- Contributor bio content for a Western NY grower-breeder whose name will be added later.
- Contributor bio content for John Gilboy, tied to the living-soil and phenotypic-expression article.
- Article content:
  - "Organic Farming and Phenotypic Expression" by John Gilboy from Gilly's Blog, dated January 11, 2026.
  - "Modern Loads, Old Wires: Why Your Extension Cord Is the Weakest Link" by JayDee the Hashishin.

## How The Content Was Organized

- `index.html` is the editorial homepage. It introduces Bud Rich Radio, explains the audience, highlights the two available articles, and routes visitors into articles, resources, community, contributors, about, and listen sections.
- `about.html` uses the provided About copy as the core brand story, broken into mission, meaning, and audience sections.
- `articles.html` organizes the two provided long-form pieces into a clean article archive.
- `organic-farming-phenotypic-expression.html` turns John Gilboy's Gilly's Blog text into a readable feature article about living soil and expression.
- `modern-loads-old-wires.html` turns JayDee's safety article into a structured long-form guide.
- `resources.html` creates a cannabis education hub from the real article topics and leaves clear room for future education lanes.
- `listen.html` creates a future-ready show archive without inventing episodes, guests, audio embeds, or platform links.
- `community.html` gives the brand a community landing page without pretending user posts or social channels were provided.
- `chat.html` adds "The Green Room," a dedicated cannabis live chatroom with channels, join flow, message history, reactions, reports, and Supabase-ready realtime persistence.
- `contributors.html` lists contributors directly represented in the provided source content and now includes submitted bios for John Gilboy, Tony Beirman, and a name-pending Western NY grower-breeder.
- `contact.html` is structured for future contact details, because no email address, social link, phone number, or working form endpoint was provided.

## Pages Created

- Home
- About
- Articles & Blogs
- Organic Farming and Phenotypic Expression
- Modern Loads, Old Wires
- Resources
- Listen
- Community
- The Green Room Chat
- Contributors
- Contact

## Design And Content Choices

- The site uses a premium cannabis media/radio direction: deep black, cream, moss green, gold, amber, and clay accents.
- Generated bitmap images were used for the hero and article visuals:
  - `assets/images/bud-rich-radio-hero.png`
  - `assets/images/living-soil-phenotype.png`
  - `assets/images/grow-room-electrical-safety.png`
- The copy was reorganized into stronger headings, summaries, cards, calls to action, and reading flows.
- The header now integrates the original `Contact`, `Contributors`, Bud Rich Radio home link, and full "from seed to smoke, no mids, no myths" tagline across the site.
- No fake episodes, guests, sponsors, credentials, medical claims, or contact details were added.
- The chatroom includes local demo persistence for development and Supabase schema/setup instructions for production realtime use.
- Cannabis education is structured around the content actually supplied: living soil, phenotypic expression, grow-room setup, electrical safety, and real cannabis conversation.

## Missing Or Recommended Future Content

- Real podcast/radio episode links, embeds, dates, titles, and show summaries.
- Official contact email, social profiles, newsletter provider, or working form endpoint.
- Additional contributor bios, headshots, links, and specialties.
- Sponsor or partner details if Bud Rich Radio wants a public sponsor page.
- More educational articles on strains, terpenes, breeding, processing, responsible use, and cannabis culture.
- Real community submissions, comments, questions, and story prompts.

## Deployment Notes

This is a static site. It can be opened directly from `index.html`, served locally with any static server, deployed to GitHub Pages, or deployed to Vercel as a static project.
