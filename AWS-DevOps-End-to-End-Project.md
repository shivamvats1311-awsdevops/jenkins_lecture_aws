# AWS DevOps End-to-End Project
### A Hands-On Teaching Guide Using Terraform, EC2, and S3

---

## How to Use This Document

This is a classroom-ready, hands-on project. Every step has two parts:

- **🔧 Do This** — the actual command or code to run.
- **💡 Understand This** — a plain-language explanation, often with a real-world analogy, so students grasp *why*, not just *what*.

By the end, students will have built a small but complete DevOps pipeline: **Terraform provisions an EC2 server, that server automatically does work and stores its output in an S3 bucket — all defined as code, and all destroyable with one command.**

---

## 1. Introduction

### What are we building?

Imagine you're opening a small restaurant. You don't build the kitchen by hand every single day — you write down a blueprint once (layout, equipment, wiring), and workers follow that blueprint to set everything up identically, every time. If the restaurant burns down, you just rebuild from the blueprint instead of re-inventing it.

That blueprint approach is exactly what **Infrastructure as Code (IaC)** does for cloud computing. Instead of manually clicking buttons in the AWS Console to create servers and storage, we **write code that describes what we want**, and a tool builds it for us — consistently, repeatably, and version-controlled like any other software.

In this project, we use:

| Tool/Service | Role in the Project | Real-World Analogy |
|---|---|---|
| **Terraform** | The tool that reads our blueprint and builds real AWS resources | The construction crew that reads the blueprint and builds the restaurant |
| **EC2 (Elastic Compute Cloud)** | A virtual server that does actual work | A rented commercial kitchen space — you get compute power without owning physical hardware |
| **S3 (Simple Storage Service)** | Durable, scalable file/object storage | A giant, infinitely expandable storage warehouse where you drop off and pick up boxes (files) by name |

### The End-to-End Workflow We're Building

```
[Your Laptop]
     |
     |  terraform apply
     v
[Terraform] --creates--> [EC2 Instance] --generates a file & uploads--> [S3 Bucket]
     |
     |  terraform destroy
     v
[Everything cleaned up, no leftover AWS charges]
```

By the end of this lab, students will understand:
1. How to describe cloud infrastructure as code.
2. How to provision a compute resource (EC2).
3. How to provision and use durable storage (S3).
4. How to connect the two into a real, working mini-pipeline.
5. How to tear it all down safely (a core DevOps habit — no forgotten resources, no surprise bills).

---

## 2. Prerequisites

Before starting, make sure each student has:

1. **An AWS Account** (Free Tier is enough).
2. **AWS CLI installed** — this is how our laptop "talks" to AWS.
3. **Terraform installed** (version 1.5 or later recommended).
4. **A code editor** (VS Code recommended).
5. **Basic terminal/command-line comfort.**
6. **An IAM user** (not the root account) with programmatic access keys and permissions for EC2 and S3.

> 💡 **Analogy:** Think of the root AWS account as the restaurant *owner*, who should never be doing daily kitchen work. The IAM user is like a *manager* you hire with a specific keycard that only opens the kitchen and storage room (EC2 and S3) — not the accounting office (billing) or HR (IAM itself). This is the principle of **least privilege**, a core DevOps/security concept.

### Installing the Tools

**🔧 Do This — Install AWS CLI (example for Linux/macOS):**
```bash
curl "https://awscli.amazonaws.com/AWSCLIV2.pkg" -o "AWSCLIV2.pkg"
sudo installer -pkg AWSCLIV2.pkg -target /
aws --version
```

**🔧 Do This — Install Terraform (macOS via Homebrew example):**
```bash
brew tap hashicorp/tap
brew install hashicorp/tap/terraform
terraform -version
```

> For Windows, use the official installers from `aws.amazon.com/cli` and `terraform.io/downloads`. Verify both tools with `aws --version` and `terraform -version` before proceeding.

**💡 Understand This:**
The AWS CLI is your **translator** — it lets your terminal speak AWS's language. Terraform is your **project manager** — it reads your infrastructure blueprint (`.tf` files) and tells AWS (through APIs) exactly what to build, change, or remove.

---

## 3. Configuring AWS Credentials

**🔧 Do This:**
```bash
aws configure
```
You'll be prompted for:
```
AWS Access Key ID [None]: <your-access-key>
AWS Secret Access Key [None]: <your-secret-key>
Default region name [None]: us-east-1
Default output format [None]: json
```

**💡 Understand This:**
This step stores your credentials locally (in `~/.aws/credentials`) so that any tool — AWS CLI or Terraform — can use them automatically without you typing a password every time.

> 💡 **Analogy:** This is like giving your house key to a trusted courier service (Terraform) so it can enter and set up furniture (resources) on your behalf, without you standing at the door for every delivery.

> ⚠️ **Security Note for Students:** Never hardcode access keys inside `.tf` files or commit them to GitHub. Treat them like a house key — if it's exposed publicly, anyone can walk in.

---

## 4. Core Concepts Before We Code

### 4.1 What is Terraform, really?

Terraform works in three simple phases, every single time:

| Phase | Command | What Happens |
|---|---|---|
| **Write** | You write `.tf` files | You describe the *desired* end state |
| **Plan** | `terraform plan` | Terraform compares desired state vs. current state and shows you a preview |
| **Apply** | `terraform apply` | Terraform makes real AWS API calls to create/update resources |

**💡 Analogy:** Think of `terraform plan` as a **furniture assembly instruction preview** — it tells you "I'm going to add 2 shelves and 1 table" before you actually screw anything together. `terraform apply` is the actual assembly.

### 4.2 What is EC2?

EC2 gives you a virtual computer in the cloud — you choose its size (CPU/RAM), operating system, and network settings. You pay only for the time it runs.

**💡 Analogy:** EC2 is like renting a hotel room instead of building a house. You get a fully functional room (server) for as long as you need it, and you check out (terminate) when done — no long-term commitment, no maintenance burden.

### 4.3 What is S3?

S3 stores **objects** (files) inside **buckets** (containers). It's not a hard drive attached to a computer — it's independent, durable storage accessible from anywhere via a unique name and API.

**💡 Analogy:** S3 is like a **self-storage warehouse with unlimited units**. You don't need to own the warehouse building (server) — you just rent a labeled unit (bucket), and you can drop off or retrieve boxes (files) anytime, from anywhere, without ever visiting the warehouse in person.

### 4.4 Why connect EC2 and S3?

In real DevOps pipelines, compute (EC2) generates data — logs, reports, backups, build artifacts — and that data needs a durable home (S3) so it survives even if the EC2 server is deleted.

**💡 Analogy:** EC2 is like a chef cooking a meal (doing work). S3 is the walk-in freezer where the finished dishes are stored so they aren't lost even if the kitchen (server) closes for the night.

---

## 5. Step-by-Step Implementation

### Step 0: Project Folder Setup

**🔧 Do This:**
```bash
mkdir aws-devops-e2e-project
cd aws-devops-e2e-project
touch main.tf variables.tf outputs.tf
```

**💡 Understand This:**
- `main.tf` — the core blueprint (resources we want).
- `variables.tf` — reusable, configurable inputs (like settings you can tweak without touching the main blueprint).
- `outputs.tf` — values Terraform prints back to us after building (like a receipt showing what was built and its details).

---

### Step 1: Declare the AWS Provider

**🔧 Do This** — add to `main.tf`:
```hcl
terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}
```

Add to `variables.tf`:
```hcl
variable "aws_region" {
  description = "AWS region to deploy resources into"
  type        = string
  default     = "us-east-1"
}
```

**💡 Understand This:**
The `provider` block tells Terraform *which cloud* to talk to (AWS, in this case) and *where* (which region — think of a region as a specific country/city where AWS has data centers). Variables let us change settings like region without rewriting our whole blueprint — like changing the address on a shipping label instead of redesigning the whole package.

**🔧 Do This — Initialize Terraform:**
```bash
terraform init
```

**💡 Understand This:**
`terraform init` downloads the AWS "plugin" (provider) Terraform needs to understand how to talk to AWS. Think of it as installing the specific translator dictionary for the AWS language before any conversation can happen.

---

### Step 2: Create an S3 Bucket (Our Storage Warehouse)

**🔧 Do This** — add to `main.tf`:
```hcl
resource "random_id" "bucket_suffix" {
  byte_length = 4
}

resource "aws_s3_bucket" "devops_bucket" {
  bucket = "devops-e2e-project-${random_id.bucket_suffix.hex}"

  tags = {
    Name        = "DevOps-E2E-Bucket"
    Environment = "Training"
  }
}

resource "aws_s3_bucket_versioning" "devops_bucket_versioning" {
  bucket = aws_s3_bucket.devops_bucket.id
  versioning_configuration {
    status = "Enabled"
  }
}
```

You'll also need the `random` provider — add it to the `required_providers` block from Step 1:
```hcl
    random = {
      source  = "hashicorp/random"
      version = "~> 3.5"
    }
```

**💡 Understand This:**
- S3 bucket names must be **globally unique across all of AWS**, so we append a random suffix — like how two people can't have the exact same email address on the same provider, so you add numbers to make yours unique.
- **Versioning** keeps old copies of a file when it's overwritten — like a "track changes" history for your storage warehouse, so accidental overwrites or deletions aren't permanent disasters.

---

### Step 3: Provision the EC2 Instance

First, we need to tell EC2 *which door it's allowed to open* (a Security Group) and *what to do when it boots up* (User Data script).

**🔧 Do This** — add to `main.tf`:
```hcl
resource "aws_security_group" "devops_sg" {
  name        = "devops-e2e-sg"
  description = "Allow SSH access for training purposes"

  ingress {
    description = "SSH"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]  # For training only — restrict this in real projects!
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "devops-e2e-sg"
  }
}
```

**💡 Understand This:**
A **Security Group** is a virtual firewall around your EC2 instance. The `ingress` rule says "allow traffic coming IN on port 22 (SSH)" and `egress` says "allow traffic going OUT anywhere." 

> 💡 **Analogy:** Think of the Security Group as the bouncer at a club entrance — it decides who's allowed in (ingress) and what's allowed to leave (egress). Opening SSH (port 22) to `0.0.0.0/0` means "anyone in the world can knock on this door" — fine for a quick classroom lab, but in real-world production you'd restrict this to specific trusted IP addresses only.

Now the EC2 instance itself:

```hcl
data "aws_ami" "amazon_linux" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-*-x86_64"]
  }
}

resource "aws_instance" "devops_server" {
  ami                    = data.aws_ami.amazon_linux.id
  instance_type          = "t2.micro"
  vpc_security_group_ids = [aws_security_group.devops_sg.id]

  user_data = <<-EOF
              #!/bin/bash
              echo "Hello from EC2! Deployed by Terraform on $(date)" > /home/ec2-user/report.txt
              EOF

  tags = {
    Name = "devops-e2e-ec2"
  }
}
```

**💡 Understand This:**
- The `data "aws_ami"` block **looks up** the latest official Amazon Linux image ID instead of us hardcoding it — like asking "what's today's freshest bread?" instead of writing down yesterday's loaf number, which might be sold out tomorrow.
- `t2.micro` is a small, Free-Tier-eligible instance size — think of it as choosing a "studio apartment" instead of a "mansion" when you only need a small workspace.
- `user_data` is a script that runs automatically the **first time** the server boots — like a note taped to a new employee's desk that says "as soon as you arrive, do this task." Here, it creates a simple report file.

**🔧 Do This — Preview and apply:**
```bash
terraform plan
terraform apply
```
Type `yes` when prompted.

**💡 Understand This:**
`terraform plan` is your dress rehearsal — it shows exactly what will be created (1 S3 bucket, 1 security group, 1 EC2 instance) without touching real infrastructure yet. `terraform apply` performs the real build. This plan-then-apply habit prevents costly, accidental changes — a core DevOps discipline.

---

### Step 4: Connect EC2 to S3 — The End-to-End Workflow

Right now, EC2 and S3 exist independently — the "chef" (EC2) is cooking, but has no permission to walk into the "freezer" (S3) to store food. We fix that with an **IAM Role**, then update the EC2 user data to actually upload a file to S3.

**🔧 Do This** — add IAM role and instance profile to `main.tf`:
```hcl
resource "aws_iam_role" "ec2_s3_role" {
  name = "devops-e2e-ec2-s3-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "ec2_s3_access" {
  name = "ec2-s3-upload-policy"
  role = aws_iam_role.ec2_s3_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["s3:PutObject", "s3:GetObject", "s3:ListBucket"]
      Resource = [
        aws_s3_bucket.devops_bucket.arn,
        "${aws_s3_bucket.devops_bucket.arn}/*"
      ]
    }]
  })
}

resource "aws_iam_instance_profile" "ec2_profile" {
  name = "devops-e2e-instance-profile"
  role = aws_iam_role.ec2_s3_role.name
}
```

**💡 Understand This:**
An **IAM Role** is a *temporary, revocable badge* that grants specific permissions — unlike an IAM *user*, it's not tied to a person but to a resource (here, the EC2 instance itself).

> 💡 **Analogy:** Imagine the chef (EC2) needs freezer access. Instead of giving them a personal, permanent master key (which is risky if lost), the restaurant issues a **role-based keycard** that only opens the freezer door and nothing else, and can be revoked instantly if the chef leaves. That's exactly what an IAM Role + Policy does — it's scoped, temporary, and precise.

Now update the EC2 resource's `user_data` to actually **use** this access, and attach the instance profile:

**🔧 Do This** — modify the `aws_instance` block:
```hcl
resource "aws_instance" "devops_server" {
  ami                    = data.aws_ami.amazon_linux.id
  instance_type          = "t2.micro"
  vpc_security_group_ids = [aws_security_group.devops_sg.id]
  iam_instance_profile   = aws_iam_instance_profile.ec2_profile.name

  user_data = <<-EOF
              #!/bin/bash
              echo "Hello from EC2! Deployed by Terraform on $(date)" > /home/ec2-user/report.txt
              yum install -y aws-cli
              aws s3 cp /home/ec2-user/report.txt s3://${aws_s3_bucket.devops_bucket.bucket}/reports/report.txt
              EOF

  tags = {
    Name = "devops-e2e-ec2"
  }
}
```

**💡 Understand This:**
This is the **heart of the end-to-end workflow**:
1. EC2 boots up.
2. It generates a small report file (simulating real work — logs, build output, backups).
3. Using its IAM Role "keycard," it uploads that file directly into our S3 bucket — no manual login, no hardcoded password, all automated.

This mirrors real DevOps pipelines: a build server compiles code and uploads the artifact to storage; a batch job processes data and archives results; a backup script snapshots a database and ships it to S3 — same pattern, different content.

**🔧 Do This — apply the changes:**
```bash
terraform plan
terraform apply
```

---

### Step 5: Verify the Workflow Actually Worked

**🔧 Do This — check the S3 bucket via CLI:**
```bash
aws s3 ls s3://$(terraform output -raw bucket_name)/reports/
```

To make this work smoothly, add to `outputs.tf`:
```hcl
output "bucket_name" {
  description = "Name of the S3 bucket created"
  value       = aws_s3_bucket.devops_bucket.bucket
}

output "ec2_public_ip" {
  description = "Public IP address of the EC2 instance"
  value       = aws_instance.devops_server.public_ip
}
```

Re-run `terraform apply` if you add outputs after the first apply — Terraform will just print the outputs without recreating existing resources.

**💡 Understand This:**
`terraform output` retrieves values Terraform recorded after building your infrastructure — like a receipt with tracking numbers. We use it here to programmatically grab our bucket's name instead of copy-pasting it manually, keeping our verification scriptable and repeatable (another DevOps principle: automate verification, don't eyeball it).

**🔧 Do This — optionally download and inspect the file:**
```bash
aws s3 cp s3://$(terraform output -raw bucket_name)/reports/report.txt ./downloaded_report.txt
cat downloaded_report.txt
```

You should see something like:
```
Hello from EC2! Deployed by Terraform on <timestamp>
```

**💡 Understand This:**
If you see this output, you've just confirmed the full loop: **code → infrastructure → compute execution → durable storage → verification**, entirely hands-off after `terraform apply`. This is a miniature but *real* DevOps pipeline.

---

### Step 6: Clean Up (A Non-Negotiable DevOps Habit)

**🔧 Do This:**
```bash
terraform destroy
```
Type `yes` when prompted.

**💡 Understand This:**
`terraform destroy` reads your state file (Terraform's memory of what it built) and removes every resource it created — the EC2 instance, security group, IAM role, and S3 bucket.

> 💡 **Analogy:** This is like checking out of the hotel room (EC2) and closing your storage unit (S3) at the end of the rental period. If you forget, the meter keeps running — in AWS, that means real, ongoing charges. Cleaning up isn't optional housekeeping; it's a fundamental cost-control and hygiene habit every DevOps engineer must build.

> ⚠️ **Note:** S3 buckets with objects inside sometimes block deletion. If `terraform destroy` fails on the bucket, you can add `force_destroy = true` to the `aws_s3_bucket` resource and re-apply before destroying, so Terraform is allowed to empty the bucket automatically.

---

## 6. Recap: The Full `main.tf` Structure

By the end of the lab, students' `main.tf` should logically contain, in order:

1. `terraform` + `provider` blocks (Step 1)
2. `random_id` + `aws_s3_bucket` + `aws_s3_bucket_versioning` (Step 2)
3. `aws_security_group` (Step 3)
4. `data "aws_ami"` + `aws_instance` (Step 3, updated in Step 4)
5. `aws_iam_role` + `aws_iam_role_policy` + `aws_iam_instance_profile` (Step 4)

Plus `variables.tf` (inputs) and `outputs.tf` (results) as supporting files.

---

## 7. Conclusion

In this project, students moved from **zero to a working, automated AWS pipeline** using only three building blocks: Terraform, EC2, and S3. Along the way, they practiced the core habits of real DevOps work:

- **Infrastructure as Code** — describing infrastructure in files instead of clicking through a console, so it's versioned, reviewable, and repeatable.
- **Least-privilege access** — using IAM Roles instead of hardcoded credentials, like issuing scoped keycards instead of master keys.
- **Plan before apply** — previewing changes before committing to them, just like a dress rehearsal before a live show.
- **Automated verification** — checking that the pipeline worked using commands and outputs, not guesswork.
- **Clean teardown** — treating cloud resources like rented equipment, not something to leave running and forgotten.

### Suggested Extensions (for advanced students)

- Add a `variables.tf` value for `instance_type` so students can experiment with different sizes.
- Use Terraform **modules** to split the S3 and EC2 logic into reusable components.
- Add an S3 **lifecycle rule** to automatically archive old reports after 30 days.
- Have multiple EC2 instances (via `count` or `for_each`) all writing to the same S3 bucket, simulating a distributed pipeline.
- Store the Terraform **state file** remotely in S3 with locking, turning this into a genuinely production-style setup (note: this technically still only uses S3, so it stays within the "three services" constraint).

### Final Thought for Students

DevOps isn't about memorizing AWS service names — it's about building **repeatable, automated, observable systems**. This small project, though limited to just three tools, contains the same DNA as massive production pipelines: code describes infrastructure, compute does work, storage preserves results, and automation ties it all together. Master this loop at small scale, and the larger AWS ecosystem becomes far less intimidating.
