---
name: open-paper-finder
description: Find and download research papers, theses and books that are free to read, with their licences. Use when the user wants papers, PDFs, a literature search, full text for a DOI, or public domain books.
---

# Open paper finder

## Search

All of these work without a key:

- Biomedicine and life science: `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=TOPIC%20AND%20OPEN_ACCESS:y&format=json&resultType=core`
- Open-access journals: `https://doaj.org/api/search/articles/TOPIC?pageSize=10`
- Physics, maths, computing: `https://export.arxiv.org/api/query?search_query=all:TOPIC&max_results=10`. Wait three seconds between calls.
- Metadata for any DOI: `https://api.crossref.org/works/DOI`
- Books: `https://openlibrary.org/search.json?q=TITLE`, and `https://archive.org/advancedsearch.php?q=TITLE+AND+mediatype:texts&fl[]=identifier,licenseurl&output=json`

With the SEU MCP server connected, `find_open_papers` searches the first two at once.

OpenAlex and Semantic Scholar cover more, but limit use without a key. Unpaywall finds a free copy of a DOI and needs an email address in the request: ask the user which one to use, and never send theirs without asking.

## No free copy?

Try in this order: the author's page, their university repository, a preprint with the same title, the user's own library access, a polite email to the author. Then tell the user it is not openly available. Do not use pirate libraries or get round a paywall.

## Download

1. Read the licence. Free to read is not the same as free to republish.
2. Prefer the publisher's or repository's PDF over copies on other sites.
3. Check that the file is a PDF and that its title matches. Error pages are often saved as `.pdf`.
4. Name files `year-firstauthor-shorttitle.pdf`, and keep a list with DOI, licence, source and date.
5. Fetch one at a time with a pause. For hundreds of papers, use the bulk downloads that arXiv and Europe PMC offer.

Never cite a paper you have not opened. Say when you read only the abstract.

Working with dozens of papers? The follow-up skill `paper-library` adds duplicate removal, a licence log and citations. It is free and unlocks when you enrol and pass LIB-101 Open shelf. You can try the exercise without signing up: https://sport-ecology-university.vercel.app/llms.txt?from=skill-paper
