from pathlib import Path
from PIL import Image


def difference_hash(path: str | Path) -> str | None:
    """Return a 64-bit perceptual dHash for a readable image."""
    try:
        with Image.open(path) as image:
            pixels = list(image.convert("L").resize((9, 8)).tobytes())
        bits = 0
        for y in range(8):
            for x in range(8):
                bits = (bits << 1) | int(pixels[y * 9 + x] > pixels[y * 9 + x + 1])
        return f"{bits:016x}"
    except (OSError, ValueError):
        return None


def hash_distance(left: str | None, right: str | None) -> int | None:
    if not left or not right:
        return None
    try:
        return (int(left, 16) ^ int(right, 16)).bit_count()
    except ValueError:
        return None


def compare_images(before_path: str | Path, after_path: str | Path) -> dict:
    before = difference_hash(before_path)
    after = difference_hash(after_path)
    distance = hash_distance(before, after)
    if distance is None:
        return {"available": False, "similarityPercent": None, "recommendation": "Image comparison is unavailable; review the photographs manually."}
    similarity = round((64 - distance) / 64 * 100)
    if distance <= 6:
        note = "Before and after images look very similar. Check that the reported work is visible."
    elif distance >= 18:
        note = "Before and after images look different. Confirm they show the same location."
    else:
        note = "The images show some visual change. Verify the outcome and context manually."
    return {"available": True, "similarityPercent": similarity, "recommendation": note}


KEYWORDS = {
    "Garbage accumulation": {"garbage", "trash", "litter", "rubbish", "waste pile", "dumping"},
    "Plastic pollution": {"plastic", "bottle", "wrapper", "polythene"},
    "Overflowing dustbins": {"overflow", "dustbin", "bin", "full bin"},
    "Water leakage": {"leak", "leaking", "pipe", "tap"},
    "Water wastage": {"water wastage", "running water", "wasting water"},
    "Electricity wastage": {"electricity", "lights on", "fans on", "energy wastage"},
    "Poor sanitation": {"sanitation", "sewage", "toilet", "drain"},
    "Recycling issues": {"recycling", "segregation", "recyclable", "e-waste"},
    "Tree plantation requirement": {"tree", "sapling", "plantation", "planting"},
    "Campus cleanliness": {"clean-up", "cleanup", "campus clean", "cleanliness"},
}


def recommend_category(text: str) -> dict:
    normalized = " ".join(text.lower().split())
    scores = {category: sum(phrase in normalized for phrase in words) for category, words in KEYWORDS.items()}
    best = max(scores, key=scores.get)
    score = scores[best]
    return {"available": score > 0, "recommendedCategory": best if score else None,
            "confidence": round(min(0.95, 0.55 + 0.12 * (score - 1)), 2) if score else 0,
            "method": "keyword recommendation", "requiresHumanReview": True}
