#!/bin/bash
# ZeroLeak Cloud Backup Script
# Syncs local blob storage to S3-compatible cloud storage (AWS S3, Cloudflare R2, MinIO)
#
# Usage: ./backup-to-cloud.sh [--provider s3|r2] [--dry-run]
#
# Environment Variables Required:
#   BACKUP_BUCKET      - Target bucket name
#   BACKUP_ENDPOINT    - S3 endpoint URL (required for R2/MinIO)
#   AWS_ACCESS_KEY_ID  - Access key
#   AWS_SECRET_ACCESS_KEY - Secret key
#   STORAGE_LOCAL_PATH - Local blob storage path (default: ./data/blobs)

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Defaults
PROVIDER="s3"
DRY_RUN=""
LOCAL_PATH="${STORAGE_LOCAL_PATH:-./data/blobs}"
BUCKET="${BACKUP_BUCKET:-}"
ENDPOINT="${BACKUP_ENDPOINT:-}"

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --provider)
            PROVIDER="$2"
            shift 2
            ;;
        --dry-run)
            DRY_RUN="--dryrun"
            shift
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            exit 1
            ;;
    esac
done

# Validation
if [[ -z "$BUCKET" ]]; then
    echo -e "${RED}Error: BACKUP_BUCKET environment variable is required${NC}"
    exit 1
fi

if [[ ! -d "$LOCAL_PATH" ]]; then
    echo -e "${RED}Error: Local storage path does not exist: $LOCAL_PATH${NC}"
    exit 1
fi

# Build endpoint argument
ENDPOINT_ARG=""
if [[ -n "$ENDPOINT" ]]; then
    ENDPOINT_ARG="--endpoint-url $ENDPOINT"
fi

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}ZeroLeak Cloud Backup${NC}"
echo -e "${GREEN}========================================${NC}"
echo -e "Provider:    ${YELLOW}$PROVIDER${NC}"
echo -e "Bucket:      ${YELLOW}$BUCKET${NC}"
echo -e "Local Path:  ${YELLOW}$LOCAL_PATH${NC}"
[[ -n "$ENDPOINT" ]] && echo -e "Endpoint:    ${YELLOW}$ENDPOINT${NC}"
[[ -n "$DRY_RUN" ]] && echo -e "${YELLOW}DRY RUN MODE - No changes will be made${NC}"
echo ""

# Perform sync
echo -e "${GREEN}Starting backup...${NC}"
aws s3 sync "$LOCAL_PATH" "s3://$BUCKET/blobs/" \
    $ENDPOINT_ARG \
    $DRY_RUN \
    --storage-class STANDARD_IA \
    --only-show-errors

echo ""
echo -e "${GREEN}Backup completed successfully!${NC}"

# Show stats
BLOB_COUNT=$(find "$LOCAL_PATH" -type f | wc -l)
TOTAL_SIZE=$(du -sh "$LOCAL_PATH" 2>/dev/null | cut -f1)
echo -e "Local blobs: ${YELLOW}$BLOB_COUNT${NC} files (${YELLOW}$TOTAL_SIZE${NC})"
