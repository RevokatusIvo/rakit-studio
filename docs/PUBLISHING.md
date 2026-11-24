# Publishing your fork on GitHub

The repository is MIT-licensed and self-hosted. Publishing the source does not
publish your local projects or grant anyone access to your API keys.

Before the first push, verify what is staged:

```bash
git status --short
git diff --cached --stat
git check-ignore data/rakit.sqlite data/master.key .env
```

Never add data/, .env, an encryption key, browser traces with private information,
or real client material. The provided example backup and screenshots use clearly
labeled synthetic data. Dependencies/build caches are ignored and are not part of
the source archive.

Create an empty repository in your GitHub account, then use its actual URL:

```bash
# Needed only if you extracted an archive without .git:
git init -b main

git add .
git commit -m "Initial open-source release of Rakit Studio"
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

If origin already exists, inspect `git remote -v` and change it only to your
intended repository. Do not paste provider keys or agent tokens into Git commands.
Rakit does not execute these publishing commands for you.

The included CI workflow runs type checks, unit/API tests, a production smoke
test, dependency audit and a browser journey. Enable GitHub's private vulnerability
reporting or provide your own security contact before accepting public users.

For a new release, update package.json/version and the verification record, rerun
the checks, and publish source only. Users configure their own provider keys/model
IDs after creating an account on their own instance.
