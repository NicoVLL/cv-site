# One repo holds two separate apps, the Site and the Hub

Nicolás wants everything personal in one place, but the Site is public and has no database, while the Hub holds private data about several people. Both live in one repo and are deployed as two apps at two addresses, so a failure in the Hub cannot take the CV down and the Site never handles a session or private data. A single app would have been less to set up, and two repos would have split work that shares a design. No personal data goes in the repo.
