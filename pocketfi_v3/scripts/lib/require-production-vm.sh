#!/usr/bin/env bash
# Exit with instructions when run on Google Cloud Shell (not a persistent VM).

require_production_vm() {
  if [[ -d /google/devshell ]] || [[ "${HOSTNAME:-}" == cs-* ]]; then
    cat >&2 <<'EOF'

ERROR: Run this on your GCP Compute Engine VM — not Google Cloud Shell.

Cloud Shell has no systemd (Caddy cannot start) and system changes do not persist.

Deploy from Cloud Shell by SSH-ing to the VM:

  gcloud compute instances list
  export GCP_HOST=YOUR_VM_EXTERNAL_IP
  export GCP_USER=madaswath
  export GCP_INSTANCE=pocket
  export GCP_ZONE=asia-south1-c
  cd ~/Quantum-Finance/pocketfi_v3 && ./scripts/deploy-gcp.sh

Or open an SSH session on the VM, then:

  cd ~/Quantum-Finance/pocketfi_v3
  sudo ./deploy/host-setup-debian.sh
  ./scripts/redeploy-fresh.sh

EOF
    exit 1
  fi
}
