# The image of blog (design 9.17): built with the pinned Blood toolchain and Clang, run on a
# small glibc image with the binary, the files it reads at run time and zone data.
#
# Run `vein build` before `docker build`: the image copies gen/.
# The master key is never copied: give the container VEIN_MASTER_KEY (config/deploy.yml does).

# Debian 13: Blood needs Clang 16 or newer (Debian 12 ships 14). Both stages use one release, so
# the binary finds the glibc it was built against.
FROM debian:trixie-slim AS build
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl clang lld git \
 && rm -rf /var/lib/apt/lists/*
# Blood's installer (https://github.com/anomalyco/blood) at the tag of the toolchain package.blood
# pins, asked for that version (with no version it installs the latest release).
RUN curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/v0.0.25/tools/install/install.sh -o /tmp/install.sh \
 && sh /tmp/install.sh --version 0.0.25 \
 && /root/.blood/bin/blood toolchain install 0.0.25
ENV PATH=/root/.blood/bin:$PATH
WORKDIR /app
COPY package.blood package.lock main.blood ./
COPY app app
COPY db db
COPY gen gen
# This app finds Vein on the machine that generated it, so the image build needs a Git source:
# regenerate with `vein new --vein-tag TAG` or `--vein-rev SHA`, or edit package.blood to name
# https://github.com/igbanam/vein.git, then add `RUN blood pkg fetch` here.
# On x86-64 the build targets x86-64-v3 (AVX2) by default; for a host without AVX2, build with
# BLOOD_CPU=generic (add ENV BLOOD_CPU=generic above this line).
RUN blood build blog.main --release -o /app/bin/blog

FROM debian:trixie-slim
# Zone data for time zones, and the certificate authorities for outgoing TLS (mail, storage).
# By hand (Task 17): ffmpeg (ffmpeg, ffprobe) and poppler-utils (pdftoppm), which the posts'
# video and PDF covers are previewed with (vein.storage.Previewer.Tools finds them in /usr/bin).
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates tzdata ffmpeg poppler-utils \
 && rm -rf /var/lib/apt/lists/*
# The app runs as its own user, never root.
RUN useradd --system --user-group --uid 1000 --home-dir /app --shell /usr/sbin/nologin app
WORKDIR /app
COPY --from=build /app/bin/blog ./blog
COPY public public
COPY assets assets
COPY config/app.toml config/importmap.toml config/recurring.toml config/
# The sealed credentials: readable by the app (vein keeps the file 0600), never writable by it.
COPY --chown=root:app --chmod=0640 config/credentials.enc config/
COPY config/locales config/locales
# The app writes only these folders; everything else in the image belongs to root.
RUN mkdir -p db storage tmp && chown app:app db storage tmp
# The SQLite database lives on a volume (config/deploy.yml mounts one).
VOLUME /app/db
# Uploaded files (vein.storage.Blobs.Disk) live on a volume (config/deploy.yml mounts one).
VOLUME /app/storage
USER app:app
ENV VEIN_ENV=production
EXPOSE 3000
STOPSIGNAL SIGTERM
# No HEALTHCHECK: Kamal's proxy probes /up (config/deploy.yml). `serve --prepare` creates the
# database if it is missing and migrates it before serving: no shell, no entry-point script.
CMD ["./blog", "serve", "--prepare", "--addr", "0.0.0.0", "--port", "3000"]
