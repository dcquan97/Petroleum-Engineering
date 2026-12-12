Rails.application.routes.draw do
  namespace :api do
    namespace :v1 do
      get "health/live", to: "health#live"
      get "health/ready", to: "health#ready"
      get "public/news", to: "public_content#news"
      get "public/news/:slug", to: "public_content#post"
      get "public/pages/:slug", to: "public_content#page"
      get "public/people", to: "public_content#people"
      get "public/programme", to: "public_content#programme"
      get "public/research", to: "public_content#research"
      get "public/impact", to: "public_content#impact"

      get "public/website", to: "public_website#show"
      get "public/media/:key", to: "public_website#media"

      namespace :admin do
        resource :session, only: %i[show create destroy]
        resource :website, only: %i[show update], controller: "website" do
          post :publish, on: :member
        end
        resources :media, only: %i[index create], controller: "media" do
          member do
            get :file, action: :download
            post :publish
            post :unpublish
          end
        end
        get "pages", to: "content#page_registry"
        get "pages/:slug", to: "content#fixed_page"
        post "pages/:slug/recover", to: "content#recover_page"
        resources :content, only: %i[index show create update destroy] do
          member do
            post :submit_review
            post :approve_review
            post :return_review
            get :preview
            get :revisions
            post :publish
            post :unpublish
            post "revisions/:revision_id/restore", action: :restore
          end
        end
      end
    end
  end
end
