### Building and running your application

Put your application settings in the repository-root `.env` file. Compose passes
those settings to the running container; the `NEXT_PUBLIC_*` settings are also
provided at build time because Next.js embeds them in the client bundle.

Start or rebuild the application after changing `.env` by running:
`docker compose up --build`.

Your application will be available at http://localhost:3000.

### Share a temporary public URL with Cloudflare Tunnel

The Compose file includes a Cloudflare Quick Tunnel for temporary testing. Start
the app and tunnel with `docker compose up --build`, then find the generated
`https://…trycloudflare.com` address in the `cloudflared` service logs:

```sh
docker compose logs -f cloudflared
```

Open that URL to access the app from the internet. Quick Tunnels use a temporary
URL and are intended for testing, not production hosting. Stop the app and
tunnel with `docker compose down`.

### Deploying your application to the cloud

First, build your image, e.g.: `docker build -t myapp .`.
If your cloud uses a different CPU architecture than your development
machine (e.g., you are on a Mac M1 and your cloud provider is amd64),
you'll want to build the image for that platform, e.g.:
`docker build --platform=linux/amd64 -t myapp .`.

Then, push it to your registry, e.g. `docker push myregistry.com/myapp`.

Consult Docker's [getting started](https://docs.docker.com/go/get-started-sharing/)
docs for more detail on building and pushing.

### References
* [Docker's Node.js guide](https://docs.docker.com/language/nodejs/)