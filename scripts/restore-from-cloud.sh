#!/bin/bash
# ZeroLeak Cloud Restore Script
# Restores blob storage from S3-compatible cloud storage
#
# Usage: ./restore-from-cloud.sh [--provider s3|r2] [--dry-run]
#
# Environment Variables Required:
#   BACKUP_BUCKET      - Source bucket name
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

# Build endpoint argument
ENDPOINT_ARG=""
if [[ -n "$ENDPOINT" ]]; then
    ENDPOINT_ARG="--endpoint-url $ENDPOINT"
fi

# Create local directory if it doesn't exist
mkdir -p "$LOCAL_PATH"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}ZeroLeak Cloud Restore${NC}"
echo -e "${GREEN}========================================${NC}"
echo -e "Provider:    ${YELLOW}$PROVIDER${NC}"
echo -e "Bucket:      ${YELLOW}$BUCKET${NC}"
echo -e "Local Path:  ${YELLOW}$LOCAL_PATH${NC}"
[[ -n "$ENDPOINT" ]] && echo -e "Endpoint:    ${YELLOW}$ENDPOINT${NC}"
[[ -n "$DRY_RUN" ]] && echo -e "${YELLOW}DRY RUN MODE - No changes will be made${NC}"
echo ""

# Confirm before restore
if [[ -z "$DRY_RUN" ]]; then
    echo -e "${YELLOW}WARNING: This will download files from cloud storage.${NC}"
    read -p "Continue? (y/N): " confirm
    if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
        echo "Restore cancelled."
        exit 0
    fi
fi

# Perform sync
echo -e "${GREEN}Starting restore...${NC}"
aws s3 sync "s3://$BUCKET/blobs/" "$LOCAL_PATH" \
    $ENDPOINT_ARG \
    $DRY_RUN \
    --only-show-errors

echo ""
echo -e "${GREEN}Restore completed successfully!${NC}"

# Show stats
BLOB_COUNT=$(find "$LOCAL_PATH" -type f | wc -l)
TOTAL_SIZE=$(du -sh "$LOCAL_PATH" 2>/dev/null | cut -f1)
echo -e "Local blobs: ${YELLOW}$BLOB_COUNT${NC} files (${YELLOW}$TOTAL_SIZE${NC})"
