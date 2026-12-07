"""
S3-compatible Neon Object Storage client and presigned URL helpers for LandPulse AI.

Follows Neon Object Storage S3 requirements:
- Path-style addressing (`addressing_style="path"`)
- SigV4 signing (`signature_version="s3v4"`)
- Credentials and endpoint read strictly from Neon-injected environment variables
"""

from __future__ import annotations

import logging
import os
import re
import uuid
from datetime import datetime, timezone
from functools import lru_cache
from typing import Any

import boto3
from botocore.client import Config
from botocore.exceptions import BotoCoreError, ClientError

logger = logging.getLogger(__name__)

_REQUIRED_ENV_VARS = (
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_ENDPOINT_URL_S3",
    "AWS_REGION",
)
_FILENAME_SAFE_RE = re.compile(r"[^A-Za-z0-9._-]+")


class StorageError(RuntimeError):
    """Raised when Neon Object Storage is unconfigured or an S3 call fails."""


def get_bucket_name() -> str:
    """Return the target Neon Object Storage bucket name (default 'uploads')."""
    return os.getenv("NEON_STORAGE_BUCKET", "uploads").strip() or "uploads"


def is_storage_configured() -> bool:
    """Return True when all required Neon Object Storage S3 env vars are populated."""
    return all(bool(os.getenv(name, "").strip()) for name in _REQUIRED_ENV_VARS)


@lru_cache(maxsize=1)
def get_s3_client():
    """Return a cached boto3 S3 client configured for Neon Object Storage."""
    if not is_storage_configured():
        raise RuntimeError(
            "Neon Object Storage is not configured. Missing one or more S3 environment variables."
        )

    return boto3.client(
        "s3",
        endpoint_url=os.getenv("AWS_ENDPOINT_URL_S3", "").strip(),
        region_name=os.getenv("AWS_REGION", "").strip(),
        aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID", "").strip(),
        aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY", "").strip(),
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
        ),
    )


def sanitize_filename(filename: str) -> str:
    """Sanitize a user-provided filename into a safe single path segment."""
    base = os.path.basename(filename or "evidence-file").strip()
    cleaned = _FILENAME_SAFE_RE.sub("-", base).strip(".-")
    return (cleaned or "evidence-file")[:80]


def build_object_key(prefix: str, filename: str, user_id: int | None = None) -> str:
    """Build a collision-free object key scoped by prefix and optional user ID."""
    clean_prefix = _FILENAME_SAFE_RE.sub("-", prefix.strip().lower()).strip("-") or "grievances"
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    safe_name = sanitize_filename(filename)
    token = uuid.uuid4().hex[:10]
    if user_id is not None:
        return f"{clean_prefix}/user-{user_id}/{date_part}/{token}-{safe_name}"
    return f"{clean_prefix}/{date_part}/{token}-{safe_name}"


def upload_bytes(
    *,
    object_key: str,
    data: bytes,
    content_type: str = "application/octet-stream",
) -> dict[str, Any]:
    """Upload raw bytes to the configured Neon Object Storage bucket."""
    bucket = get_bucket_name()
    try:
        client = get_s3_client()
        response = client.put_object(
            Bucket=bucket,
            Key=object_key,
            Body=data,
            ContentType=content_type or "application/octet-stream",
        )
    except (BotoCoreError, ClientError, RuntimeError) as exc:
        raise StorageError(f"Failed to upload '{object_key}' to bucket '{bucket}': {exc}") from exc

    etag = str(response.get("ETag", "")).strip('"')
    return {
        "bucket": bucket,
        "object_key": object_key,
        "content_type": content_type or "application/octet-stream",
        "size_bytes": len(data),
        "etag": etag,
    }


def create_presigned_download_url(object_key: str, expires_in: int = 3600) -> str:
    """Generate a short-lived SigV4 presigned GET URL for a private bucket object."""
    bucket = get_bucket_name()
    try:
        client = get_s3_client()
        return client.generate_presigned_url(
            "get_object",
            Params={"Bucket": bucket, "Key": object_key},
            ExpiresIn=expires_in,
        )
    except (BotoCoreError, ClientError, RuntimeError) as exc:
        raise StorageError(f"Failed to presign '{object_key}' in bucket '{bucket}': {exc}") from exc


def delete_object(object_key: str) -> None:
    """Delete an object from the configured Neon Object Storage bucket."""
    bucket = get_bucket_name()
    client = get_s3_client()
    client.delete_object(Bucket=bucket, Key=object_key)


def check_storage_health() -> dict[str, Any]:
    """Return Object Storage configuration and live bucket connectivity status."""
    bucket = get_bucket_name()
    region = os.getenv("AWS_REGION", "").strip() or None
    if not is_storage_configured():
        return {
            "configured": False,
            "connected": False,
            "bucket": bucket,
            "region": region,
        }

    try:
        client = get_s3_client()
        client.head_bucket(Bucket=bucket)
        return {
            "configured": True,
            "connected": True,
            "bucket": bucket,
            "region": region,
        }
    except (BotoCoreError, ClientError, Exception) as exc:
        logger.warning("Neon Object Storage head_bucket check failed: %s", exc)
        return {
            "configured": True,
            "connected": False,
            "bucket": bucket,
            "region": region,
            "error": str(exc),
        }
