# What makes and restores the copies of the Hub's database: pg_dump, which cannot
# be older than the database, and age, which encrypts. The README says how to use it.
FROM postgres:18-alpine
ADD --checksum=sha256:63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd \
  https://github.com/FiloSottile/age/releases/download/v1.4.0/age-v1.4.0-linux-amd64.tar.gz /tmp/age.tar.gz
RUN tar -xzf /tmp/age.tar.gz -C /usr/local/bin --strip-components=1 age/age age/age-keygen && rm /tmp/age.tar.gz
COPY --chmod=755 commands/ /usr/local/bin/
WORKDIR /copy
ENTRYPOINT []
