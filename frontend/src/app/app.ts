import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from './core/auth.service';
import { MotogpApiService } from './core/motogp-api.service';
import { GrandPrix, RaceResult, Rider, Team } from './core/models';

type Section = 'teams' | 'riders' | 'grandprix';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  username = '';
  password = '';
  section: Section = 'grandprix';
  error = '';
  loading = false;
  teamForm = { name: '', manufacturer: '' };
  editingTeamId: number | null = null;

  teams: Team[] = [];
  riders: Rider[] = [];
  grandPrix: GrandPrix[] = [];
  selectedGrandPrix: GrandPrix | null = null;
  results: RaceResult[] = [];

  constructor(
    readonly auth: AuthService,
    private readonly api: MotogpApiService
  ) {}

  login(): void {
    this.error = '';
    this.auth.setCredentials(this.username, this.password);
    this.password = '';

    this.api.getCurrentUser().subscribe({
      next: profile => {
        this.auth.setRole(profile.role);
        this.username = profile.username;
        this.loadSection();
      },
      error: (error: unknown) => {
        this.auth.logout();
        this.handleError(error);
      }
    });
  }

  logout(): void {
    this.auth.logout();
    this.teams = [];
    this.riders = [];
    this.grandPrix = [];
    this.results = [];
    this.selectedGrandPrix = null;
    this.error = '';
  }

  showSection(section: Section): void {
    this.section = section;
    this.selectedGrandPrix = null;
    this.results = [];
    this.loadSection();
  }

  loadSection(): void {
    this.error = '';
    this.loading = true;

    if (this.section === 'teams') {
      this.api.getTeams().subscribe({
        next: page => {
          this.teams = page.content;
          this.loading = false;
        },
        error: (error: unknown) => this.handleError(error)
      });
    } else if (this.section === 'riders') {
      this.api.getRiders().subscribe({
        next: page => {
          this.riders = page.content;
          this.loading = false;
        },
        error: (error: unknown) => this.handleError(error)
      });
    } else {
      this.api.getGrandPrix().subscribe({
        next: page => {
          this.grandPrix = page.content;
          this.loading = false;
        },
        error: (error: unknown) => this.handleError(error)
      });
    }
  }

  selectGrandPrix(grandPrix: GrandPrix): void {
    this.selectedGrandPrix = grandPrix;
    this.results = [];
    this.error = '';
    this.loading = true;

    this.api.getResults(grandPrix.id).subscribe({
      next: page => {
        this.results = page.content;
        this.loading = false;
      },
      error: error => this.handleError(error)
    });
  }

  downloadPdf(): void {
    if (!this.selectedGrandPrix) {
      return;
    }

    this.api.getResultsPdf(this.selectedGrandPrix.id).subscribe({
      next: pdf => {
        const url = URL.createObjectURL(pdf);
        const link = document.createElement('a');
        link.href = url;
        link.download = `grand-prix-${this.selectedGrandPrix!.id}-results.pdf`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: error => this.handleError(error)
    });
  }

  private handleError(error: unknown): void {
    this.loading = false;

    if (error instanceof HttpErrorResponse) {
      this.error = error.status === 401
        ? 'Identifiants invalides. Vérifie ton nom d’utilisateur et ton mot de passe.'
        : error.status === 403
          ? 'Accès refusé pour ce compte.'
          : `Erreur API (${error.status}). Vérifie que le backend fonctionne.`;
      return;
    }

    this.error = 'Une erreur inattendue est survenue.';
  }

  editTeam(team: Team): void {
    this.editingTeamId = team.id;
    this.teamForm = {
      name: team.name,
      manufacturer: team.manufacturer
    };
  }

  cancelTeamEdit(): void {
    this.editingTeamId = null;
    this.teamForm = { name: '', manufacturer: '' };
  }

  saveTeam(): void {
    this.error = '';

    const request = this.editingTeamId === null
      ? this.api.createTeam(this.teamForm)
      : this.api.updateTeam(this.editingTeamId, this.teamForm);

    request.subscribe({
      next: () => {
        this.cancelTeamEdit();
        this.loadSection();
      },
      error: (error: unknown) => this.handleError(error)
    });
  }

  deleteTeam(team: Team): void {
    if (!window.confirm(`Delete team "${team.name}"?`)) {
      return;
    }

    this.api.deleteTeam(team.id).subscribe({
      next: () => this.loadSection(),
      error: (error: unknown) => this.handleError(error)
    });
  }
}
