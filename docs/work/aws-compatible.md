# Run Lolly Work on AWS or MulgaDC Spinifex

Run Lolly Work on Kubernetes, on one virtual machine or as a ready-made disk image, on any cloud with the AWS APIs. [MulgaDC Spinifex](https://mulgadc.com) is one of them, a private cloud on your own hardware.

<a id="run-work-on-aws-or-mulgadc-spinifex"></a>

**Tested on** a MulgaDC Spinifex sandbox between 26 and 29 October 2026, with the AWS command line tools 2.38. The one-machine installation used Lolly Work 1.1.3. None has been run on Amazon's own cloud yet.

<!--i:eti-grid-->
## Pick an installation

| Installation | What runs where | Good for |
|---|---|---|
| **[Kubernetes](#kubernetes)** | The [Lolly Work chart](platform-deployment.md) on an EKS cluster, with RDS and S3 | Teams that run Kubernetes, and render workers that scale |
| **[Lolly appliance](#lolly-appliance-preview)** (preview) | openSUSE Leap 16.1 Immutable with K3s, Lolly Work and its own PostgreSQL, imported as your own machine image | A host that updates itself and can roll back |
| **[One VM](#one-vm)** | An EC2 virtual machine runs the [ready-made package](ready-made-package.md): Lolly Work, PostgreSQL, the web app and Caddy in Docker Compose | The fewest parts to look after |
| **[One VM with managed services](#one-vm-with-managed-services)** | The same VM, with the database on RDS PostgreSQL and files on S3 | Database backups and file storage handled by the cloud |

In each one, the test signed in as the first owner, listed the tools, created a project, rendered files and restarted the instance. [Not tested yet](#not-tested-yet) lists the gaps.

<!--i:eti-sliders-->
## Point the AWS tools at Spinifex

On AWS, skip this section.

Spinifex serves its compute, identity, database, Kubernetes and registry APIs from one
endpoint and object storage (S3) from another. Add a profile to `~/.aws/config`, with your
own region and your Spinifex hostnames in place of the sandbox's:

```ini
[profile spinifex]
region = us-west-1
endpoint_url = https://api.spx3.com
services = spinifex-services
s3 =
  addressing_style = path

[services spinifex-services]
s3 =
  endpoint_url = https://s3.spx3.com
```

Keep the access key in `~/.aws/credentials` under the same profile name, then check both
endpoints:

```bash
export AWS_PROFILE=spinifex
aws sts get-caller-identity
aws s3 ls
```

Certificates on Spinifex services (the database, the registry) are signed by the
installation's own certificate authority. Inside a Spinifex virtual machine, download that
certificate from the metadata service:

```bash
curl -fsS http://169.254.169.254/spinifex/ca.pem -o spinifex-ca.pem
```

::: warning Check the certificate's fingerprint first
Compare its fingerprint with the one your Spinifex administrator publishes before you trust
the file.
:::

<!--i:eti-monitor-->
## One VM

1. Launch a Debian 13 or Ubuntu 24.04 instance with at least 2 vCPUs, 4 GiB of memory and
   40 GB of disk. Allow TCP 80 and TCP and UDP 443 in its security group, and SSH only from
   your administrators' addresses.
2. Install Docker.
3. Follow [Install the ready-made package](ready-made-package.md) from
   [Write the installation folder](ready-made-package.md#write-the-installation-folder)
   onwards.

<!--i:eti-layers-->
## One VM with managed services

Start from **One VM**, then move the database and files out.

**Database.** Create a PostgreSQL 18 instance in the same network as the VM, and allow port
5432 from the VM's security group only:

```bash
aws rds create-db-instance --db-instance-identifier lolly-work \
  --engine postgres --engine-version 18 --db-instance-class db.t3.small \
  --allocated-storage 20 --master-username lollyadmin \
  --master-user-password "$DB_PASSWORD" \
  --vpc-security-group-ids "$DB_SECURITY_GROUP"
```

::: note Leave out `--publicly-accessible`
Spinifex refuses the flag, because the database endpoint is a private address in the VPC.
:::

Create an empty database named `lolly` on that instance before the first start, for example with `createdb`.

Lolly Work connects with full certificate verification. Put the Spinifex certificate authority
where the server container can read the file, and set the connection to verify the host name:

```text
DATABASE_URL=postgres://lollyadmin:<password>@<database endpoint>:5432/lolly?sslmode=verify-full
NODE_EXTRA_CA_CERTS=/app/spinifex-ca.pem
```

**Files.** Create a bucket and a user that can reach that bucket only:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject",
                 "s3:AbortMultipartUpload", "s3:ListMultipartUploadParts"],
      "Resource": "arn:aws:s3:::<bucket>/*" },
    { "Effect": "Allow",
      "Action": ["s3:ListBucket", "s3:ListBucketMultipartUploads", "s3:GetBucketLocation"],
      "Resource": "arn:aws:s3:::<bucket>" }
  ]
}
```

Give Lolly Work the bucket in `instance.json` and the user's key as the secret
`LW_BLOBS_S3_CREDENTIAL`, written `<access key id>:<secret access key>`:

```json
"blobs": {
  "driver": "s3",
  "s3": { "bucket": "<bucket>", "region": "us-west-1",
          "endpoint": "https://s3.spx3.com", "prefix": "lolly-work" }
}
```

On AWS, leave out `endpoint`. Lolly Work checks the store when it starts and logs what it found.
For a store that loses content types,
read [Stores that drop object metadata](configuration.md#blobs).

<!--i:eti-lock-->
## Put a load balancer in front

An Application Load Balancer can end HTTPS for Lolly Work with a certificate from ACM.

1. **Certificate.** Import your certificate, its key and its chain into ACM:

   ```bash
   aws acm import-certificate --certificate fileb://work.crt \
     --private-key fileb://work.key --certificate-chain fileb://chain.crt
   ```

2. **A plain HTTP port for the load balancer.** In the installation folder, add a site to the
   `Caddyfile` that serves Lolly Work over HTTP on its own port, publish that port in `compose.yaml`
   (`- 8080:8080` under the `caddy` service's `ports`), and allow port 8080 into the instance
   only from the load balancer's security group:

   ```text
   :8080 {
     reverse_proxy server:8787
   }
   ```

3. **Load balancer, target group and listener.** A single subnet was accepted on the sandbox.
   Check the target with Lolly Work's `/healthz`:

   ```bash
   aws elbv2 create-load-balancer --name lolly-work --type application \
     --scheme internet-facing --subnets "$SUBNET" --security-groups "$LB_SECURITY_GROUP"
   aws elbv2 create-target-group --name lolly-work --protocol HTTP --port 8080 \
     --vpc-id "$VPC" --target-type instance --health-check-path /healthz
   aws elbv2 register-targets --target-group-arn "$TARGET_GROUP" --targets Id="$INSTANCE",Port=8080
   aws elbv2 create-listener --load-balancer-arn "$LOAD_BALANCER" --protocol HTTPS --port 443 \
     --certificates CertificateArn="$CERTIFICATE" \
     --default-actions Type=forward,TargetGroupArn="$TARGET_GROUP"
   ```

4. **The address.** Point your domain at the load balancer's DNS name, and use that domain as
   Lolly Work's domain when you write the installation folder.

In the test, live editing worked through the load balancer. An edit reached the second person in 173 ms, the median of 20.

::: warning Count both proxies for client addresses
The load balancer adds the client's address to `X-Forwarded-For`. With Caddy between the
load balancer and Lolly Work, add the VPC range to Caddy's `trusted_proxies` and set
`trustedProxyHops` to `2`. Otherwise Lolly Work's per-address
[rate limits](configuration.md#ratelimit) apply to everyone at once rather than to each
person.
:::

To cache public files at an edge as well, see
[Put a CDN in front of Lolly Work](edge-cdn.md).

<!--i:eti-gauge-->
## Measured render speed

A 4 vCPU, 8 GiB instance rendered 13 to 18 one-page SVG and PNG files a second, without a Chromium worker.

::: details How the speed was measured
The test sent 300 render jobs at each level through the load balancer from outside the cloud, to the ready-made package with RDS and S3. All 600 jobs succeeded.

| Jobs at once | Renders per second | Time per job, median | Time per job, 95th percentile | Queue and render on the server, 95th percentile | Server CPU |
|---|---|---|---|---|---|
| 10 | 13.4 | 610 ms | 856 ms | 251 ms | about 1.2 cores |
| 25 | 17.9 | 1,249 ms | 1,783 ms | 1,025 ms | about 1.6 cores |

The rate limit was raised for the test. With the default limit, one address gets about 0.4 renders a second after a short burst.
:::

<!--i:eti-hexagon-->
## Kubernetes

1. **Create the cluster.** Create the cluster and a node group with two roles:
   one for the cluster and one for the nodes, which needs `AmazonEKSWorkerNodePolicy`,
   `AmazonEKS_CNI_Policy` and `AmazonEC2ContainerRegistryReadOnly`. The node group's role
   flag is `--node-role`:

   ```bash
   aws eks create-cluster --name lolly --kubernetes-version 1.32 \
     --role-arn "$CLUSTER_ROLE" --access-config authenticationMode=API \
     --resources-vpc-config subnetIds="$SUBNET",endpointPublicAccess=true
   aws eks create-nodegroup --cluster-name lolly --nodegroup-name lolly-nodes \
     --node-role "$NODE_ROLE" --subnets "$SUBNET"
   aws eks update-kubeconfig --name lolly
   ```

   On Spinifex, an EKS cluster is K3s 1.32 on Alpine Linux.
2. **Let the nodes reach the database.** Allow port 5432 into the database's security group
   from the node group's security group. Without that rule the chart's migration Job times
   out.
3. **Choose where images come from.** Nodes with internet access pull Lolly Work's signed images
   from GitHub's registry by digest; nothing more is needed. To use your own ECR registry,
   copy each image together with its signature, then refer to it as
   `<repositoryUri>@<digest>`:

   ```bash
   oras cp -r ghcr.io/lolly-tools/lolly-work-server@<digest> <repositoryUri>:<tag>
   cosign verify --certificate-oidc-issuer https://token.actions.githubusercontent.com \
     --certificate-identity-regexp '^https://github\.com/lolly-tools/lolly-work/\.github/workflows/release\.yml@refs/tags/v' \
     <repositoryUri>@<digest>
   ```

   `oras cp -r` copies the signature with the image, so `cosign verify` passes against your
   registry; `cosign copy` does not copy the current signature format, on AWS ECR either.
4. **Install the chart.** Follow [Lolly Work on Kubernetes](platform-deployment.md) with an
   external database. Mount the Spinifex certificate authority as described in the chart's
   [PostgreSQL certificate verification](https://github.com/lolly-tools/lolly-work/blob/main/deploy/helm/POSTGRES-TLS.md),
   and add the `blobs` block from **One VM with managed services** to the instance
   configuration. Production mode needs a catalogue generation; see
   [what production mode needs from a pack](configuration.md#instance).
5. **Check readiness.** `kubectl -n lolly get pods` should show Lolly Work ready. If not,
   `/readyz` lists the checks that failed.

<!--i:eti-package-->
## Lolly appliance (preview)

The [Lolly appliance](https://github.com/lolly-tools/lolly-work/tree/main/deploy/appliance)
is a disk image with openSUSE Leap 16.1 Immutable, Lolly Work, its own PostgreSQL and HTTPS.

::: note Preview
The appliance uses the Leap 16.1 release candidate, and no image is published. Build the disk yourself or take it from Lolly Work's CI build, as in step 1.
:::

Pick **k3s**, the default, or **podman** for a small machine. The podman profile uses about half the memory when idle. `lolly-update` applies signed updates, and the host rolls back when Lolly Work does not start after a host update.

![The Lolly appliance on its k3s profile: people reach Lolly Work over HTTPS with the machine's own certificate, and Lolly Work keeps its records in its own PostgreSQL. An administrator reaches Cockpit through an SSH tunnel, because Cockpit answers only from local networks, and manages the openSUSE Leap 16.1 Immutable host, which updates in snapshots and can roll back.](/info/diagrams/work-deployment/appliance.svg)

Spinifex does not offer `ImportImage` or `ImportSnapshot`, so bring the image in through
a volume and a snapshot:

1. **Get the x86_64 raw disk.** Build `lolly-appliance-<version>-x86_64.raw` with the
   appliance's `build.sh` on an x86_64 Linux host, or take the compressed raw disk from
   Lolly Work's CI build, and check it against `SHA256SUMS`.
2. **Write the disk onto a new 20 GiB volume** from any Linux instance in the same zone. On a
   new volume, `conv=sparse` skips the empty blocks:

   ```bash
   zstd -dc lolly-appliance-<version>-x86_64.raw.zst | dd of=/dev/vdb bs=4M conv=sparse,fsync
   ```

3. **Configure the first boot.** The appliance reads a Combustion script (your SSH key and
   options such as the owner's email) from its own small partition labelled `ignition`. With
   mtools, on the written volume:

   ```bash
   mmd -i /dev/vdb3 ::combustion
   mcopy -i /dev/vdb3 script ::combustion/script
   ```

   [Configure the first boot](https://github.com/lolly-tools/lolly-work/tree/main/deploy/appliance#configure-the-first-boot)
   has an example script and the options.
4. **Snapshot, register and launch.** Detach and snapshot the volume, and register the
   snapshot with `aws ec2 register-image --boot-mode uefi --architecture x86_64
   --root-device-name /dev/sda1 --virtualization-type hvm` and the snapshot as the root
   device. Set the disk size when you register or when you launch, for example 40 GB on a
   `c6a.large`.
5. **Sign in.** `lolly-appliance owner-link` over SSH prints the owner's one-time setup link.
   Cockpit answers only from local networks, so reach port 9090 through an SSH tunnel.

In the test, Lolly Work was ready about 150 seconds after launch and used 1.5 GiB of memory.

<!--i:eti-flask-->
## Not tested yet

- Amazon's own cloud
- the Chromium render worker, and many render workers under load
- several Lolly Work replicas
- a restore of the managed database from a backup
- certificates issued by ACM
- network load balancers
- GPUs
