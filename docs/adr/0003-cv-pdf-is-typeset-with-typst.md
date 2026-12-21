# The CV PDF is typeset with Typst, separately from the web page

The CV PDF has its own design, a strict one-page limit and must be readable by applicant tracking systems, so we generate it at build time from a Typst template that reads the same data as the Site. Printing an HTML page with headless Chromium would have kept everything in HTML and CSS, but it gives less control over page breaks and is heavy to run in a build. We accept a second templating language and two layouts to maintain; the content is shared, so only the design can diverge.
