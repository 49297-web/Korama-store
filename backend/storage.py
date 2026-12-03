import os
import requests
import cloudinary
import cloudinary.uploader


def init_storage(force: bool = False):
    cloud_name = (os.environ.get("CLOUDINARY_CLOUD_NAME") or "").strip()
    api_key = (os.environ.get("CLOUDINARY_API_KEY") or "").strip()
    api_secret = (os.environ.get("CLOUDINARY_API_SECRET") or "").strip()

    if not cloud_name or not api_key or not api_secret:
        raise RuntimeError(
            "Missing Cloudinary credentials. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
        )

    cloudinary.config(
        cloud_name=cloud_name,
        api_key=api_key,
        api_secret=api_secret,
        secure=True,
    )
    return True


def put_object(path: str, data: bytes, content_type: str = "application/octet-stream") -> dict:
    init_storage()

    clean_path = path.lstrip("/")
    folder_part, filename = os.path.split(clean_path)
    public_id, _ = os.path.splitext(filename)

    upload_options = {
        "resource_type": "auto",
        "overwrite": True,
    }
    if folder_part:
        upload_options["folder"] = folder_part
    if public_id:
        upload_options["public_id"] = public_id

    result = cloudinary.uploader.upload(data, **upload_options)

    return {
        "path": clean_path,
        "url": result.get("secure_url") or result.get("url"),
        "secure_url": result.get("secure_url"),
        "public_id": result.get("public_id"),
        "content_type": content_type,
        "result": result,
    }


def get_object(path: str) -> bytes:
    init_storage()

    clean_path = path.lstrip("/")
    if clean_path.startswith("http://") or clean_path.startswith("https://"):
        url = clean_path
    else:
        cloud_name = (os.environ.get("CLOUDINARY_CLOUD_NAME") or "").strip()
        url = f"https://res.cloudinary.com/{cloud_name}/image/upload/{clean_path}"

    resp = requests.get(url, timeout=60)
    resp.raise_for_status()
    return resp.content
