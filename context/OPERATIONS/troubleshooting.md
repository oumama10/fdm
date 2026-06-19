# Troubleshooting

## Import Stuck or Failed
- Check the file extension and magic bytes validation first.
- Inspect Celery worker logs for OCR or PDF task failure.
- Confirm the import record moved from `en_attente` to `en_revision` and then to `brouillon` or `rejete`.
- Validate classification completeness before confirming reception.

## Stock Does Not Match Expectations
- Review `MouvementStock` entries around the suspected transaction.
- Check whether the resource is consommable or bien inventaire.
- Verify return decisions and decharge validation did not double-count or skip an instance.

## Decharge PDF Missing
- Check that `backend/static/decharge_header.png` or a fallback logo exists.
- Verify the `media_data` volume and `MEDIA_ROOT` mount.
- Regenerate the PDF through the decharge endpoint or Celery task.

## Notifications Missing
- Confirm the sender uses `create_notification` with the expected object and window.
- Check deduplication windows; identical messages may be intentionally suppressed.
- Verify the target user role is active.
