ARG RUBY_VERSION=3.4.8
FROM ruby:${RUBY_VERSION}-slim-bookworm AS base
WORKDIR /app
ENV BUNDLE_FROZEN=true BUNDLE_WITHOUT=test
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq5 imagemagick \
    && rm -rf /var/lib/apt/lists/*

FROM base AS build
RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential libpq-dev \
    && rm -rf /var/lib/apt/lists/*
COPY backend/Gemfile backend/Gemfile.lock ./
RUN bundle install

FROM base AS runtime
ENV RAILS_ENV=production PORT=3000
RUN groupadd --gid 10001 app \
    && useradd --uid 10001 --gid 10001 --no-create-home app
COPY --from=build /usr/local/bundle /usr/local/bundle
COPY backend/ ./
RUN mkdir -p log tmp/pids storage && chown -R app:app log tmp storage
USER app
EXPOSE 3000
CMD ["bundle", "exec", "puma", "-C", "config/puma.rb"]
