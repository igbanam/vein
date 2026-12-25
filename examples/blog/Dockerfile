# The image of blog (design 9.17): build with the pinned Blood toolchain and Clang, run on a
# small glibc image with the binary, the files it reads at run time and zone data.
#
# Run `vein build` before `docker build`: the image copies gen/.
# The master key is never copied: give the container VEIN_MASTER_KEY (config/deploy.yml does).

FROM debian:bookworm-slim AS build
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl clang git \
 && rm -rf /var/lib/apt/lists/*
# Blood's installer (https://github.com/anomalyco/blood) at the tag of the toolchain package.blood
# pins, asked for that version (with no version it installs the latest release).
RUN curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/v0.0.23/tools/install/install.sh -o /tmp/install.sh \
 && sh /tmp/install.sh --version 0.0.23 \
 && /root/.blood/bin/blood toolchain install 0.0.23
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

FROM debian:bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates tzdata \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/bin/blog /app/bin/blog
COPY public public
COPY assets assets
COPY config/app.toml config/importmap.toml config/credentials.enc config/
COPY config/locales config/locales
# The SQLite database lives on a volume (config/deploy.yml mounts one).
VOLUME /app/db
ENV VEIN_ENV=production
EXPOSE 3000
CMD ["/app/bin/blog", "serve"]
