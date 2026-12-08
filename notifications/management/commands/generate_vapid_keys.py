from django.core.management.base import BaseCommand

from notifications.webpush import generate_vapid_keypair


class Command(BaseCommand):
    help = "Print a new VAPID key pair for WEBPUSH_VAPID_PUBLIC_KEY and WEBPUSH_VAPID_PRIVATE_KEY. Nothing is stored."

    def handle(self, *args, **options):
        public_key, private_key = generate_vapid_keypair()
        self.stdout.write(f"WEBPUSH_VAPID_PUBLIC_KEY={public_key}")
        self.stdout.write(f"WEBPUSH_VAPID_PRIVATE_KEY={private_key}")
