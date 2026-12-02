import json

from django.core.management.base import BaseCommand

from integrations.signer import AssertionSigner, generate_private_key_pem


class Command(BaseCommand):
    help = (
        "Print the public key entry producers put in INTERNAL_COMMERCIAL_PUBLIC_KEYS. "
        "With --generate, print a new Ed25519 private key instead: run that on a trusted machine, never in a shared log."
    )

    def add_arguments(self, parser):
        parser.add_argument("--generate", action="store_true")

    def handle(self, *args, generate=False, **options):
        if generate:
            self.stdout.write(generate_private_key_pem())
            self.stderr.write("Store it as INTEGRATIONS_SIGNING_KEY with a new INTEGRATIONS_SIGNING_KEY_ID, then delete this output.")
            return
        signer = AssertionSigner.from_settings()
        self.stdout.write(json.dumps({signer.key_id: signer.public_key_pem()}))
