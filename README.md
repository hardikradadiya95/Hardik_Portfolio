# Hardik Radadiya - Engineering Portfolio

A dependency-free, bilingual portfolio for full-time Hardware and Embedded Systems Engineering applications in Germany. It uses only HTML5, CSS3, and vanilla JavaScript, and is compatible with GitHub Pages.

## Run locally with Live Server

1. Open this workspace in VS Code.
2. Install the **Live Server** extension if it is not already installed.
3. Open [index.html](./index.html), then select **Go Live** in the VS Code status bar.
4. Visit the local address shown by Live Server, usually similar to `http://127.0.0.1:5500`.

There is no build step and no package installation.

## Edit portfolio content

All content is centrally managed in [data.js](./data.js). English and German versions are separate under `en` and `de`.

### Personal details and contact

- Edit `profile.name`, `profile.title`, `profile.email`, and `profile.linkedInUrl`.
- Keep the email and LinkedIn fields empty until a public contact method is ready. The site will show disabled, non-clickable placeholders instead of broken links.
- Update the hero information in `en.hero` and `de.hero`.

### Profile and company images

- Add the portrait as [assets/images/profile.webp](./assets/images/profile.webp).
- The site displays initials until that file successfully loads; it will not show a broken image icon.
- Configure company logo paths and official links in `settings.companyLogos` and `settings.companyWebsites`.
- Configure university logo paths and official links in `settings.universityLogos` and `settings.universityWebsites`.
- Store organisation logo files in [assets/images/logos/](./assets/images/logos/). Missing or invalid logos automatically fall back to initials.
- Add optional project photograph paths to a project's `images` array. Images are lazy-loaded and automatically hidden if a path fails.

### Experience, skills, projects, thesis, education, and certifications

- Experience entries support role, dates, responsibilities, technical contributions, technologies, related links, logos, and project photographs.
- Keep experience records in reverse chronological order.
- Skill categories are in `skillCategories`.
- Professional and academic project objects include every public case-study field: objective, individual contribution, hardware, software, implementation, validation, verified results, technologies, repository, and photographs.
- Set `isPublic: false` for any draft. With `settings.publicMode: true` (the default), drafts do not render on the public portfolio.
- Set `featured: true` on an approved public project to include it in the homepage Featured Projects section; it remains hidden until at least one featured project is public.
- Update only verified, non-confidential information. Do not add private company data, unverified performance claims, or personal residential addresses.
- Thesis, education, and certification data are maintained independently in each language section.

### CV downloads

Use the existing PDF paths:

- [assets/documents/CV_English.pdf](./assets/documents/CV_English.pdf)
- [assets/documents/CV_German.pdf](./assets/documents/CV_German.pdf)

The site checks each document at runtime. A download link appears for the selected language only if its file passes a lightweight PDF header/trailer check. Missing or invalid files remain hidden.

## Interaction and accessibility

- Language and theme choices are validated and saved in the visitor's browser.
- The navigation highlights the current section and closes with `Escape` on mobile.
- Reduced-motion preferences are respected.
- Content remains visible when JavaScript or reveal animations are unavailable.

## Publish later with GitHub Pages

1. Push this folder to a GitHub repository.
2. Open **Settings > Pages** in the repository.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the repository's default branch and the `/ (root)` folder.

The project uses relative paths, so no GitHub Pages build configuration is required.

## Structure

```text
.
|- index.html            # Semantic document structure
|- style.css             # Responsive dark/light design system
|- script.js             # Rendering, filters, navigation, and checks
|- data.js               # Central bilingual content configuration
`- assets/
   |- images/            # Portrait, logos, project images
   `- documents/         # English and German CV PDFs
```

## Update notes
Copy files into existing repository; preserve .git. Add actual CV PDFs at assets/documents/CV_English.pdf and CV_German.pdf. Add only approved project images and list paths in both language project entries in data.js. Standalone project pages are bilingual static pages; update them too when editing project content. Review all remaining original claims before publication.
