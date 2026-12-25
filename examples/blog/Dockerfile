# The image of blog (design 9.17): build with the pinned Blood toolchain and Clang, run on a
# small glibc image with the binary, the files it reads at run time and zone data.
#
# Compile the templates first (`vein views build`, or `vein build`): the image copies gen/.
# The master key is never copied: give the container VEIN_MASTER_KEY (config/deploy.yml does).

FROM debian:bookworm-slim AS build
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl clang git \
 && rm -rf /var/lib/apt/lists/*
# Blood's installer (https://github.com/anomalyco/blood); package.blood pins the toolchain.
RUN curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh -o /tmp/install.sh \
 && sh /tmp/install.sh \
 && /root/.blood/bin/blood toolchain install 0.0.22
ENV PATH=/root/.blood/bin:$PATH
WORKDIR /app
COPY package.blood package.lock main.blood ./
COPY app app
COPY db db
COPY gen gen
# This app finds Vein on the machine that generated it, so the image build needs a Git source:
# regenerate with `vein new --vein-tag TAG` or `--vein-rev SHA`, or edit package.blood to name
# https://github.com/igbanam/vein.git, then add `RUN blood pkg fetch` here.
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
